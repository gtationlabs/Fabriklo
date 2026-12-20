"use server";

import { headers } from "next/headers";
import { contactSchema } from "@/lib/messages/contact";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/lib/security/request";
import { TURNSTILE_FAILED_MESSAGE, TURNSTILE_FIELD, verifyTurnstile } from "@/lib/security/turnstile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ContactState = { ok: boolean; message: string | null };

export async function sendContactMessage(_prev: ContactState, fd: FormData): Promise<ContactState> {
  const ip = clientIp(await headers());
  if (!(await enforceRateLimit(`contact:${ip}`, 5, 60 * 60_000)).ok) return { ok: false, message: "Too many messages from this connection. Please try again later or call us." };
  if (!(await verifyTurnstile(fd.get(TURNSTILE_FIELD), ip)).ok) return { ok: false, message: TURNSTILE_FAILED_MESSAGE };
  const get = (k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string) : "");
  const parsed = contactSchema.safeParse({ name: get("name"), email: get("email").trim(), phone: get("phone").trim(), subject: get("subject"), body: get("body"), order_number: get("order_number").trim() });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("submit_contact_message", { p_name: d.name, p_email: d.email, p_phone: d.phone, p_subject: d.subject, p_body: d.body, p_order_number: d.order_number });
  if (error) return { ok: false, message: "Your message couldn't be sent. Please try again or call us." };
  return { ok: true, message: "Thanks, your message is with our team. We reply within one working day." };
}
