"use client";

import { useSyncExternalStore } from "react";
import { CheckCircle2, X, XCircle } from "lucide-react";
import { dismissToast, getServerToasts, getToasts, subscribeToasts } from "@/lib/admin/toast";

/** Bottom-right save confirmations. Hidden from screen readers: each form announces its own message. */
export function AdminToaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getServerToasts);
  return (
    <div aria-hidden className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-72 flex-col gap-2 print:hidden" data-testid="admin-toasts">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`admin-toast pointer-events-auto flex items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm shadow-lg ${t.tone === "success" ? "border-success/30" : "border-danger/30"}`}
        >
          {t.tone === "success" ? <CheckCircle2 className="size-5 shrink-0 text-success" /> : <XCircle className="size-5 shrink-0 text-danger" />}
          <span className="flex-1 font-medium text-espresso">{t.title}</span>
          <button type="button" tabIndex={-1} onClick={() => dismissToast(t.id)} className="rounded p-1 text-muted hover:bg-mist hover:text-espresso">
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
