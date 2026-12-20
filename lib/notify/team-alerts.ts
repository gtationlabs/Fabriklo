import { z } from "zod";
import { normalizeBdPhone } from "@/lib/geo/bd";

/** Team alerts (Settings → Notifications): which staff hear about which events. */
export const TEAM_ALERT_EVENTS = {
  new_order: { label: "New order", hint: "Every order placed, with total, payment and district." },
  order_needs_review: { label: "Order held for risk check", hint: "Orders the risk rules hold before packing." },
  return_request: { label: "Return or size exchange", hint: "A shopper asked to return or swap a piece." },
  contact_message: { label: "Contact form message", hint: "Someone wrote from the Contact us page." },
} as const;
export type TeamAlertEvent = keyof typeof TEAM_ALERT_EVENTS;

export const teamAlertSchema = z
  .object({
    event: z.enum(Object.keys(TEAM_ALERT_EVENTS) as [TeamAlertEvent, ...TeamAlertEvent[]]),
    channel: z.enum(["whatsapp", "email"]),
    recipient: z.string().trim().min(3).max(200),
  })
  .transform((v, ctx) => {
    if (v.channel === "email") {
      if (!z.email().safeParse(v.recipient).success) ctx.addIssue({ code: "custom", message: "Enter a valid email address" });
      return { ...v, recipient: v.recipient.toLowerCase() };
    }
    const phone = normalizeBdPhone(v.recipient);
    if (!phone) ctx.addIssue({ code: "custom", message: "Enter a Bangladeshi mobile number like 01712 345678" });
    return { ...v, recipient: phone ?? v.recipient };
  });
