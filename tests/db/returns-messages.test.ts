import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, as, createStaff, createUser, deleteUsers, oneVariant, pool, switchActor, type Sql } from "./helpers";

/** Step 4: returns/exchanges, contact messages, saved wishlists, role grid, sales report. Rolled back per test. */
let shopper: string;
let other: string;
let orders: string;
let support: string;
let owner: string;
let adminUser: string;
let analyst: string;
let orderId: string;
let itemId: string;
let itemQty: number;
let productId: string;

beforeAll(async () => {
  [shopper, other] = await Promise.all([createUser("returns-shopper"), createUser("returns-other")]);
  [orders, support, owner, adminUser, analyst] = await Promise.all([createStaff("order_manager"), createStaff("support_agent"), createStaff("super_admin"), createStaff("admin"), createStaff("analyst")]);
  // An order of our own with one line, so the suite does not depend on orders left by other test files.
  const variant = await oneVariant("p.status = 'active'");
  productId = variant.product_id;
  const [order] = await admin<{ id: string }>(
    `insert into public.orders (user_id, idempotency_key, customer_name, customer_phone, shipping_address,
       subtotal_minor, total_minor, payment_method, payment_status, is_demo)
     values ($1, $2, 'Returns Test', '+8801712345678', '{"district":"Dhaka"}', 200000, 200000, 'cod', 'cod_pending', true)
     returning id`,
    [shopper, `test-${randomUUID()}`],
  );
  orderId = order!.id;
  itemQty = 2;
  const [item] = await admin<{ id: string }>(
    `insert into public.order_items (order_id, variant_id, product_title, sku, size, color, unit_price_minor, quantity, line_total_minor)
     select $1, v.id, p.title, v.sku::text, v.size, v.color, 100000, $3, 100000 * $3
       from public.product_variants v join public.products p on p.id = v.product_id where v.id = $2
     returning id`,
    [orderId, variant.id, itemQty],
  );
  itemId = item!.id;
});
afterAll(async () => {
  // order_items and order_status_events are append-only: skip their triggers on one connection to clean up.
  const client = await pool.connect();
  try {
    await client.query(`set session_replication_role = replica`);
    await client.query(`delete from public.order_items where order_id = $1`, [orderId]);
    await client.query(`delete from public.order_status_events where order_id = $1`, [orderId]);
    await client.query(`delete from public.orders where id = $1`, [orderId]);
    await client.query(`set session_replication_role = origin`);
  } finally {
    client.release();
  }
  await deleteUsers([shopper, other, orders, support, owner, adminUser, analyst]);
  await pool.end();
});

const staff = (sub: string) => ({ role: "authenticated" as const, sub, aal: "aal2" as const });
const me = (sub: string) => ({ role: "authenticated" as const, sub });
const items = (qty = 1, size: string | null = null) => JSON.stringify([{ order_item_id: itemId, quantity: qty, exchange_size: size }]);
const ask = `select public.request_return($1, $2, 'too_small', 'Too tight on the chest', $3::jsonb) as r`;

/** Gives the test order to the shopper, delivered `daysAgo` days ago (inside the rolled-back transaction). */
async function deliveredTo(sql: Sql, user: string, daysAgo: number) {
  await sql.query("reset role");
  await sql.query(`alter table public.order_status_events disable trigger order_status_events_append_only`);
  await sql.query(`update public.orders set user_id = $1, shipment_status = 'delivered', fulfillment_status = 'fulfilled' where id = $2`, [user, orderId]);
  await sql.query(`delete from public.order_status_events where order_id = $1 and field = 'shipment_status' and to_value = 'delivered'`, [orderId]);
  await sql.query(`insert into public.order_status_events (order_id, occurred_at, field, to_value, actor_kind) values ($1, now() - make_interval(days => $2), 'shipment_status', 'delivered', 'courier')`, [orderId, daysAgo]);
  await sql.query(`alter table public.order_status_events enable trigger order_status_events_append_only`);
  await switchActor(sql, me(user));
}

describe("returns and exchanges", () => {
  it("a shopper asks for an exchange; staff approve, receive and complete it", async () => {
    await as({ role: "anon" }, async (sql) => {
      await deliveredTo(sql, shopper, 2);
      expect(await sql.errorCode(ask, [orderId, "exchange", items()])).toBe("22023");
      const [{ r }] = await sql.query<{ r: { number: string; id: string } }>(ask, [orderId, "exchange", items(1, "XL")]);
      expect(r.number).toMatch(/^RR-\d{6}$/);
      expect(await sql.errorCode(ask, [orderId, "return", items()])).toBe("23505");
      expect(await sql.query(`select id from public.return_requests`)).toHaveLength(1);

      await switchActor(sql, me(other));
      expect(await sql.query(`select id from public.return_requests`)).toHaveLength(0);
      expect(await sql.errorCode(ask, [orderId, "return", items()])).toBe("42501");

      const upd = `select public.admin_update_return($1, $2, $3, $4)`;
      await switchActor(sql, staff(support));
      expect(await sql.errorCode(upd, [r.id, "approved", "", null])).toBe("42501");
      await switchActor(sql, staff(orders));
      expect(await sql.errorCode(upd, [r.id, "exchanged", "", null])).toBe("22023");
      await sql.query(upd, [r.id, "approved", "Courier pickup booked", null]);
      await sql.query(upd, [r.id, "received", "", null]);
      expect(await sql.errorCode(upd, [r.id, "refunded", "", 100])).toBe("42501");
      await sql.query(upd, [r.id, "exchanged", "Sent XL", null]);
      const [row] = await sql.query<{ status: string }>(`select status from public.return_requests where id = $1`, [r.id]);
      expect(row!.status).toBe("exchanged");
      await switchActor(sql, { role: "service_role" });
      const audit = await sql.query(`select 1 from public.audit_events where action = 'return.update' and entity_id = $1`, [r.id]);
      expect(audit).toHaveLength(3);
    });
  });

  it("refunds need refund permission and stay within the order total", async () => {
    await as({ role: "anon" }, async (sql) => {
      await deliveredTo(sql, shopper, 1);
      const [{ r }] = await sql.query<{ r: { id: string } }>(ask, [orderId, "return", items()]);
      const upd = `select public.admin_update_return($1, $2, '', $3)`;
      await switchActor(sql, staff(adminUser));
      await sql.query(upd, [r.id, "approved", null]);
      await sql.query(upd, [r.id, "received", null]);
      expect(await sql.errorCode(upd, [r.id, "refunded", 999_999_999_999])).toBe("22023");
      await sql.query(upd, [r.id, "refunded", 50000]);
      const [row] = await sql.query<{ refund_minor: string }>(`select refund_minor from public.return_requests where id = $1`, [r.id]);
      expect(Number(row!.refund_minor)).toBe(50000);
    });
  });

  it("refuses after the 7-day window, too many pieces, and undelivered orders", async () => {
    await as({ role: "anon" }, async (sql) => {
      await deliveredTo(sql, shopper, 9);
      expect(await sql.errorCode(ask, [orderId, "return", items()])).toBe("22023");
      await deliveredTo(sql, shopper, 1);
      expect(await sql.errorCode(ask, [orderId, "return", items(itemQty + 1)])).toBe("22023");
      await switchActor(sql, { role: "service_role" });
      await sql.query(`update public.orders set shipment_status = 'in_transit' where id = $1`, [orderId]);
      await switchActor(sql, me(shopper));
      expect(await sql.errorCode(ask, [orderId, "return", items()])).toBe("22023");
    });
  });
});

describe("contact messages", () => {
  const send = `select public.submit_contact_message($1, $2, $3, $4, $5, $6)`;
  it("anyone can send; only customer staff read; customer managers update", async () => {
    await as({ role: "anon" }, async (sql) => {
      const [{ submit_contact_message: id }] = await sql.query<{ submit_contact_message: string }>(send, ["Rina", "rina@example.com", "+8801700000000", "Size help", "Is the linen shirt loose?", "fbk-100001"]);
      expect(await sql.errorCode(send, ["Rina", "not-an-email", "", "Hi", "Hello there", ""])).toBe("23514");
      expect(await sql.errorCode(`select * from public.contact_messages`)).toBe("42501");
      await switchActor(sql, me(other));
      expect(await sql.query(`select * from public.contact_messages`)).toHaveLength(0);
      await switchActor(sql, staff(support));
      const [msg] = await sql.query<{ order_number: string; status: string }>(`select order_number, status from public.contact_messages where id = $1`, [id]);
      expect(msg).toEqual({ order_number: "FBK-100001", status: "new" });
      expect(await sql.errorCode(`select public.admin_update_message($1, 'open', '')`, [id])).toBe("42501");
      await switchActor(sql, staff(adminUser));
      await sql.query(`select public.admin_update_message($1, 'closed', 'Replied by phone')`, [id]);
      await switchActor(sql, staff(analyst));
      expect(await sql.errorCode(`select public.admin_update_message($1, 'open', '')`, [id])).toBe("42501");
    });
  });
});

describe("saved wishlists", () => {
  it("shoppers manage only their own; staff see counts", async () => {
    await as(me(shopper), async (sql) => {
      await sql.query(`insert into public.wishlist_items (user_id, product_id) values ($1, $2)`, [shopper, productId]);
      expect(await sql.errorCode(`insert into public.wishlist_items (user_id, product_id) values ($1, $2)`, [other, productId])).toBe("42501");
      await switchActor(sql, me(other));
      expect(await sql.query(`select * from public.wishlist_items`)).toHaveLength(0);
      expect(await sql.errorCode(`select * from public.admin_wishlist_stats()`)).toBe("42501");
      await switchActor(sql, staff(analyst));
      const stats = await sql.query<{ product_id: string; saves: string }>(`select product_id, saves from public.admin_wishlist_stats()`);
      expect(stats.find((s) => s.product_id === productId)?.saves).toBe("1");
    });
  });
});

describe("role permission grid", () => {
  const set = `select public.admin_set_role_permission($1, $2, $3)`;
  it("only owners change roles, and never the owner role", async () => {
    await as(staff(adminUser), async (sql) => {
      expect(await sql.errorCode(set, ["analyst", "orders.read", true])).toBe("42501");
      await switchActor(sql, staff(owner));
      await sql.query(set, ["analyst", "orders.read", true]);
      expect(await sql.query(`select 1 from public.role_permissions where role_code = 'analyst' and permission_code = 'orders.read'`)).toHaveLength(1);
      await sql.query(set, ["analyst", "orders.read", false]);
      expect(await sql.query(`select 1 from public.role_permissions where role_code = 'analyst' and permission_code = 'orders.read'`)).toHaveLength(0);
      expect(await sql.errorCode(set, ["super_admin", "orders.read", false])).toBe("22023");
      expect(await sql.errorCode(set, ["analyst", "make.coffee", true])).toBe("22023");
      await switchActor(sql, { role: "service_role" });
      expect(await sql.query(`select 1 from public.audit_events where action in ('role.grant', 'role.revoke') and actor_id = $1`, [owner])).toHaveLength(2);
    });
  });
});

describe("sales report", () => {
  const rep = `select public.admin_sales_report(current_date - 30, current_date) as r`;
  it("is for analytics readers and has the expected sections", async () => {
    await as(staff(support), async (sql) => {
      expect(await sql.errorCode(rep)).toBe("42501");
      await switchActor(sql, staff(analyst));
      const [{ r }] = await sql.query<{ r: { by_day: unknown[]; summary: { orders: number } } }>(rep);
      expect(r.by_day).toHaveLength(31);
      expect(typeof r.summary.orders).toBe("number");
      expect(await sql.errorCode(`select public.admin_sales_report(current_date, current_date - 1)`)).toBe("22023");
    });
  });
});
