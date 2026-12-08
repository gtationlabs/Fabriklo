import type { MetaSource } from "@/lib/admin/meta/types";

/** Says whether figures are live from Meta, a labelled sample, or failed. */
export function SourceNote({ result, what }: { result: MetaSource<unknown>; what: string }) {
  if (result.source === "live") return <p role="status" className="rounded-lg border border-success/30 bg-success/5 p-3 text-sm text-success">Live from Meta.</p>;
  if (result.source === "error")
    return <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">Meta didn&apos;t answer: {result.message}. Check the keys and the token&apos;s permissions.</p>;
  return (
    <div role="note" data-testid="sample-note" className="rounded-lg border border-bronze/40 bg-bronze/5 p-3 text-sm text-espresso">
      <strong>Sample data.</strong> These {what} are examples so you can see the page. Add {result.missing.map((m, i) => (<span key={m}>{i ? " and " : ""}<code>{m}</code></span>))} to the server environment (Vercel → Settings → Environment Variables) to see your own.
    </div>
  );
}
