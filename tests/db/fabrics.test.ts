import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, as, createStaff, createUser, deleteUsers, pool, switchActor } from "./helpers";

/** Fabrics, options, product links and size guides: catalogue staff write, visitors read active rows. Rolled back per test. */
let catalog: string;
let support: string;
let customer: string;
let productId: string;
let categoryId: string;

beforeAll(async () => {
  catalog = await createStaff("catalog_manager");
  support = await createStaff("support_agent");
  customer = await createUser("shopper");
  productId = (await admin<{ id: string }>(`select id from public.products where status = 'active' limit 1`))[0]!.id;
  categoryId = (await admin<{ id: string }>(`select id from public.categories limit 1`))[0]!.id;
});
afterAll(async () => {
  await deleteUsers([catalog, support, customer]);
  await pool.end();
});

const staff = (sub: string) => ({ role: "authenticated" as const, sub, aal: "aal2" as const });
const insertFabric = `insert into public.fabrics (slug, name, parent_id, gsm) values ($1, $2, $3, $4) returning id`;

describe("fabrics", () => {
  it("only catalogue staff write; shoppers and support are refused", async () => {
    await as({ role: "authenticated", sub: customer }, async (sql) => {
      expect(await sql.errorCode(insertFabric, ["cotton-x", "Cotton", null, null])).toBe("42501");
      await switchActor(sql, staff(support));
      expect(await sql.errorCode(insertFabric, ["cotton-x", "Cotton", null, null])).toBe("42501");
    });
  });

  it("two levels, options, product link, public read of active rows and audit", async () => {
    await as(staff(catalog), async (sql) => {
      const [cotton] = await sql.query<{ id: string }>(insertFabric, ["cotton-t", "Cotton", null, null]);
      const [egyptian] = await sql.query<{ id: string }>(insertFabric, ["egyptian-t", "Egyptian cotton", cotton!.id, 140]);
      expect(await sql.errorCode(insertFabric, ["giza-t", "Giza", egyptian!.id, null])).toBe("22023");
      expect(await sql.errorCode(insertFabric, ["bad-gsm", "Bad", null, 5])).toBe("23514");
      expect(await sql.errorCode(insertFabric, ["tag-t", "<b>x</b>", null, null])).toBe("23514");
      await sql.query(`insert into public.fabric_options (fabric_id, kind, name, hex, price_delta_minor) values ($1, 'colour', 'Teal', '#0a624a', 0), ($1, 'extra', 'Hand embroidery', null, 45000)`, [egyptian!.id]);
      expect(await sql.errorCode(`insert into public.fabric_options (fabric_id, kind, name) values ($1, 'colour', 'Teal')`, [egyptian!.id])).toBe("23505");
      expect(await sql.errorCode(`insert into public.fabric_options (fabric_id, kind, name, hex) values ($1, 'colour', 'Bad', 'red')`, [egyptian!.id])).toBe("23514");
      await sql.query(`insert into public.fabrics (slug, name, is_active) values ('hidden-t', 'Hidden', false)`);
      await sql.query(`insert into public.product_fabrics (product_id, fabric_id) values ($1, $2)`, [productId, egyptian!.id]);

      await switchActor(sql, { role: "anon" });
      const visible = await sql.query<{ slug: string }>(`select slug from public.fabrics where slug like '%-t'`);
      expect(visible.map((r) => r.slug).sort()).toEqual(["cotton-t", "egyptian-t"]);
      const opts = await sql.query<{ name: string }>(`select name from public.fabric_options where fabric_id = $1`, [egyptian!.id]);
      expect(opts).toHaveLength(2);
      expect(await sql.errorCode(`delete from public.product_fabrics where fabric_id = $1`, [egyptian!.id])).toBe("42501");
      const stillLinked = await sql.query(`select 1 from public.product_fabrics where fabric_id = $1`, [egyptian!.id]);
      expect(stillLinked).toHaveLength(1);

      await switchActor(sql, { role: "service_role" });
      const audit = await sql.query<{ entity_type: string }>(`select entity_type from public.audit_events where actor_id = $1`, [catalog]);
      expect(new Set(audit.map((a) => a.entity_type))).toEqual(new Set(["fabrics", "fabric_options", "product_fabrics"]));
    });
  });

  it("a fabric used by a product cannot be deleted", async () => {
    await as(staff(catalog), async (sql) => {
      const [f] = await sql.query<{ id: string }>(insertFabric, ["linen-t", "Linen", null, null]);
      await sql.query(`insert into public.product_fabrics (product_id, fabric_id) values ($1, $2)`, [productId, f!.id]);
      expect(await sql.errorCode(`delete from public.fabrics where id = $1`, [f!.id])).toBe("23503");
    });
  });
});

describe("size guides", () => {
  const insertGuide = `insert into public.size_guides (name, category_id, columns, rows) values ($1, $2, $3::jsonb, $4::jsonb) returning id`;
  const cols = JSON.stringify(["Chest", "Length"]);

  it("checks the table shape and one guide per category", async () => {
    await as(staff(catalog), async (sql) => {
      await sql.query(insertGuide, ["Shirts", categoryId, cols, JSON.stringify([{ size: "M", values: ["40", "29"] }])]);
      expect(await sql.errorCode(insertGuide, ["Again", categoryId, cols, JSON.stringify([{ size: "M", values: ["40", "29"] }])])).toBe("23505");
      expect(await sql.errorCode(insertGuide, ["Ragged", null, cols, JSON.stringify([{ size: "M", values: ["40"] }])])).toBe("22023");
      expect(await sql.errorCode(insertGuide, ["Empty", null, "[]", JSON.stringify([{ size: "M", values: [] }])])).toBe("22023");
      expect(await sql.errorCode(insertGuide, ["Markup", null, JSON.stringify(["<i>x</i>"]), JSON.stringify([{ size: "M", values: ["1"] }])])).toBe("22023");
      await switchActor(sql, { role: "anon" });
      const rows = await sql.query<{ name: string }>(`select name from public.size_guides where category_id = $1`, [categoryId]);
      expect(rows.map((r) => r.name)).toEqual(["Shirts"]);
      expect(await sql.errorCode(insertGuide, ["Anon", null, cols, JSON.stringify([{ size: "M", values: ["1", "2"] }])])).toBe("42501");
    });
  });
});

describe("unused media list", () => {
  it("is for catalogue or content staff only", async () => {
    await as(staff(support), async (sql) => {
      expect(await sql.errorCode(`select * from public.admin_unused_media()`)).toBe("42501");
      await switchActor(sql, staff(catalog));
      expect(await sql.errorCode(`select * from public.admin_unused_media()`)).toBeNull();
    });
  });
});
