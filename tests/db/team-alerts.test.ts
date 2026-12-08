import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, createStaff, deleteUsers, pool, switchActor } from "./helpers";

/** Team alerts: settings managers choose recipients; events queue outbox rows. Rolled back per test. */
let adminUser: string;
let marketer: string;

beforeAll(async () => {
  [adminUser, marketer] = await Promise.all([createStaff("admin"), createStaff("marketing_manager")]);
});
afterAll(async () => {
  await deleteUsers([adminUser, marketer]);
  await pool.end();
});

const staff = (sub: string) => ({ role: "authenticated" as const, sub, aal: "aal2" as const });
const add = `insert into public.team_alerts (event, channel, recipient) values ($1, $2, $3)`;

describe("team alerts", () => {
  it("only settings managers set them up, with valid recipients", async () => {
    await as(staff(marketer), async (sql) => {
      expect(await sql.errorCode(add, ["new_order", "email", "ops@shop.com"])).toBe("42501");
      await switchActor(sql, staff(adminUser));
      await sql.query(add, ["new_order", "email", "ops@shop.com"]);
      expect(await sql.errorCode(add, ["new_order", "email", "ops@shop.com"])).toBe("23505");
      expect(await sql.errorCode(add, ["new_order", "whatsapp", "+14155550100"])).toBe("23514");
      expect(await sql.errorCode(add, ["lunch", "email", "a@b.co"])).toBe("23514");
    });
  });

  it("a contact message queues one alert per active recipient, never blocking the message", async () => {
    await as(staff(adminUser), async (sql) => {
      await sql.query(add, ["contact_message", "email", "ops@shop.com"]);
      await sql.query(add, ["contact_message", "whatsapp", "+8801712345678"]);
      await sql.query(`insert into public.team_alerts (event, channel, recipient, is_active) values ('contact_message', 'email', 'off@shop.com', false)`);
      await switchActor(sql, { role: "anon" });
      await sql.query(`select public.submit_contact_message('Rina', 'rina@example.com', '', 'Sizes please', 'Is the linen shirt loose?', '')`);
      await switchActor(sql, { role: "service_role" });
      const rows = await sql.query<{ channel: string; template_key: string; payload: { title: string } }>(
        `select channel, template_key, payload from public.notification_outbox where dedupe_key like 'team:contact_message:%' order by channel`,
      );
      expect(rows.map((r) => [r.channel, r.template_key])).toEqual([["email", "staff_alert"], ["whatsapp", "team_alert_wa"]]);
      expect(rows[0]!.payload.title).toBe("New message: Sizes please");
    });
  });
});
