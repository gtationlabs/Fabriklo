"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

type Enrollment = { factorId: string; qr: string; secret: string };

/**
 * Adds another authenticator (a second phone, or a password manager) so losing
 * one device doesn't lock you out. Also removes one while another stays.
 */
export function SecondAuthenticator({ factors }: { factors: { id: string; name: string }[] }) {
  const supabase = getSupabaseBrowserClient();
  const router = useRouter();
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function start(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    const label = name.trim().slice(0, 40) || `Authenticator ${factors.length + 1}`;
    if (factors.some((f) => f.name.toLowerCase() === label.toLowerCase())) {
      setMsg({ ok: false, text: "You already have an authenticator with that name." });
      return;
    }
    setBusy(true);
    const { data: list } = await supabase.auth.mfa.listFactors();
    for (const f of (list?.all ?? []).filter((x: { status: string }) => x.status === "unverified")) await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: label });
    setBusy(false);
    if (error || !data) {
      setMsg({ ok: false, text: "Could not start. Sign in again with your current authenticator, then retry." });
      return;
    }
    setEnrollment({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!enrollment || !/^\d{6}$/.test(code)) {
      setMsg({ ok: false, text: "Enter the 6-digit code from the new app." });
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enrollment.factorId, code });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: "That code did not work. Check the device clock and try the newest code." });
      return;
    }
    setEnrollment(null);
    setCode("");
    setName("");
    setMsg({ ok: true, text: "Authenticator added. You can now sign in with either one." });
    router.refresh();
  }

  async function remove(id: string, label: string) {
    if (factors.length < 2) return;
    if (!window.confirm(`Remove “${label}”? You will still sign in with your other authenticator.`)) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.unenroll({ factorId: id });
    setBusy(false);
    setMsg(error ? { ok: false, text: "Could not remove it. Sign in again with an authenticator code, then retry." } : { ok: true, text: `Removed “${label}”.` });
    if (!error) router.refresh();
  }

  const field = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
  return (
    <div className="space-y-3" data-testid="second-authenticator">
      {factors.length > 1 ? (
        <ul className="flex flex-wrap gap-2 text-sm">
          {factors.map((f) => (
            <li key={f.id}>
              <button type="button" disabled={busy} onClick={() => remove(f.id, f.name)} className="rounded-lg border border-danger/40 px-3 py-1 text-xs text-danger hover:bg-danger/5">Remove {f.name}</button>
            </li>
          ))}
        </ul>
      ) : null}
      {enrollment ? (
        <form onSubmit={verify} aria-label="Confirm new authenticator" className="space-y-3 rounded-lg border border-line bg-paper p-3 text-sm">
          <p>Scan this with the new app (another phone, or a password manager), then enter its 6-digit code.</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG data URI from Supabase Auth */}
          <img src={enrollment.qr} alt="QR code for the new authenticator" className="h-40 w-40 bg-white p-2" />
          <details>
            <summary className="cursor-pointer text-muted">Can&apos;t scan? Enter the key manually</summary>
            <code data-testid="new-totp-secret" className="mt-2 block break-all rounded bg-cream p-2 text-xs">{enrollment.secret}</code>
          </details>
          <label className="block">
            <span className="font-medium text-espresso">Code from the new app</span>
            <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={`${field} tracking-[0.3em]`} />
          </label>
          <button type="submit" disabled={busy} className="rounded-lg bg-bronze-strong px-4 py-2 font-medium text-cream hover:bg-bronze-deep disabled:opacity-60">{busy ? "Checking…" : "Confirm"}</button>
        </form>
      ) : (
        <form onSubmit={start} aria-label="Add another authenticator" className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            <span className="font-medium text-espresso">Name it</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Backup phone" className={field} />
          </label>
          <button type="submit" disabled={busy} className="rounded-lg border border-bronze-strong px-4 py-2 text-sm font-medium text-bronze-strong hover:bg-bronze-strong/5 disabled:opacity-60">Add another authenticator</button>
        </form>
      )}
      {msg ? <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p> : null}
    </div>
  );
}
