import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, createStaff, createUser, deleteUsers, pool, switchActor } from "./helpers";

/** Frontend Editor settings: cms.edit only, validated, audited, publicly readable. Rolled back per test. */
let editor: string;
let support: string;
let customer: string;

beforeAll(async () => {
  editor = await createStaff("content_editor");
  support = await createStaff("support_agent");
  customer = await createUser("shopper");
});
afterAll(async () => {
  await deleteUsers([editor, support, customer]);
  await pool.end();
});

const staff = (sub: string) => ({ role: "authenticated" as const, sub, aal: "aal2" as const });
const cards = { style_code: false, sale_badge: true, discount: true, colours: true, quick_add: true, wishlist: true, ratio: "1/1" };
const call = `select public.admin_update_storefront_setting($1, $2::jsonb)`;

describe("storefront editor settings", () => {
  it("only cms editors save; shoppers and other staff are refused", async () => {
    await as({ role: "anon" }, async (sql) => {
      expect(await sql.errorCode(call, ["storefront.cards", JSON.stringify(cards)])).toBe("42501");
      await switchActor(sql, { role: "authenticated", sub: customer });
      expect(await sql.errorCode(call, ["storefront.cards", JSON.stringify(cards)])).toBe("42501");
      await switchActor(sql, staff(support));
      expect(await sql.errorCode(call, ["storefront.cards", JSON.stringify(cards)])).toBe("42501");
    });
  });

  it("saves, audits and is readable by visitors", async () => {
    await as(staff(editor), async (sql) => {
      await sql.query(call, ["storefront.cards", JSON.stringify(cards)]);
      await switchActor(sql, { role: "service_role" });
      const audit = await sql.query<{ action: string }>(`select action from public.audit_events where entity_id = 'storefront.cards' and actor_id = $1`, [editor]);
      expect(audit.map((a) => a.action)).toContain("storefront.update");
      await switchActor(sql, { role: "anon" });
      const [row] = await sql.query<{ value: { ratio: string } }>(`select value from public.site_settings where key = 'storefront.cards'`);
      expect(row!.value.ratio).toBe("1/1");
    });
  });

  it("rejects unknown keys and fields, markup, off-site links and bad shapes", async () => {
    await as(staff(editor), async (sql) => {
      expect(await sql.errorCode(call, ["store.identity", JSON.stringify({ name: "X" })])).toBe("22023");
      expect(await sql.errorCode(call, ["storefront.cards", JSON.stringify({ ...cards, evil: true })])).toBe("22023");
      expect(await sql.errorCode(call, ["storefront.cards", JSON.stringify({ ...cards, ratio: "16/9" })])).toBe("22023");
      expect(await sql.errorCode(call, ["storefront.footer", JSON.stringify({ about: "<script>x</script>", bottom_note: "", show_newsletter: true, show_contact: true })])).toBe("22023");
      const header = (href: string) => JSON.stringify({ links: [{ label: "A", href }], outlets: { show: true, label: "Go", href: "/stores" }, show_search: true });
      expect(await sql.errorCode(call, ["storefront.header", header("https://evil.example")])).toBe("22023");
      expect(await sql.errorCode(call, ["storefront.header", header("//evil.example")])).toBe("22023");
      await sql.query(call, ["storefront.header", header("/men")]);
      expect(await sql.errorCode(call, ["storefront.header", JSON.stringify({ links: [], outlets: {}, show_search: true })])).toBe("22023");
    });
  });
});
