"use client";

import { useActionState, useTransition, type FormEvent, type ReactNode } from "react";
import { resetTurnstile } from "@/lib/security/turnstile-client";
import { sendContactMessage, type ContactState } from "./contact-actions";

const field = "mt-1 w-full rounded-[4px] border border-neutral-300 bg-white px-3 py-2 text-[14px] focus:border-ink focus:outline-none";
const label = "block text-[12px] font-medium uppercase tracking-[0.08em] text-neutral-700";

/** "Send us a message" form on the contact page. */
export function ContactForm({ challenge }: { challenge?: ReactNode }) {
  const [state, run, pending] = useActionState<ContactState, FormData>(async (prev, fd) => {
    const res = await sendContactMessage(prev, fd);
    if (!res.ok) resetTurnstile();
    return res;
  }, { ok: false, message: null });
  const [, startTransition] = useTransition();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(() => run(fd));
  };
  if (state.ok) return <p role="status" className="mt-8 rounded-[4px] border border-bronze-strong/30 bg-bronze-strong/5 p-4 text-[14px]">{state.message}</p>;
  return (
    <section aria-labelledby="contact-form-h" className="mt-10">
      <h2 id="contact-form-h" className="brand-title text-[13px] font-semibold uppercase tracking-[0.14em]">Send us a message</h2>
      <form onSubmit={onSubmit} aria-label="Contact us" className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block"><span className={label}>Your name</span><input name="name" required maxLength={80} autoComplete="name" className={field} /></label>
        <label className="block"><span className={label}>Email</span><input name="email" type="email" required maxLength={200} autoComplete="email" className={field} /></label>
        <label className="block"><span className={label}>Phone (optional)</span><input name="phone" type="tel" maxLength={20} autoComplete="tel" className={field} /></label>
        <label className="block"><span className={label}>Order number (optional)</span><input name="order_number" maxLength={15} placeholder="FBK-100023" className={field} /></label>
        <label className="block sm:col-span-2"><span className={label}>Subject</span><input name="subject" required maxLength={120} className={field} /></label>
        <label className="block sm:col-span-2"><span className={label}>Message</span><textarea name="body" required minLength={10} maxLength={2000} rows={5} className={field} /></label>
        {challenge ? <div className="sm:col-span-2">{challenge}</div> : null}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={pending} className="rounded-[4px] bg-bronze-strong px-5 py-2.5 text-[14px] font-medium text-white hover:bg-bronze-deep disabled:opacity-60">{pending ? "Sending…" : "Send message"}</button>
          {state.message ? <p role="alert" className="text-[13px] text-danger">{state.message}</p> : null}
        </div>
      </form>
    </section>
  );
}
