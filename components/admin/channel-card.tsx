import Link from "next/link";
import { Badge } from "./ui";

/** One service or channel with its state and where to manage it. */
export function ChannelCard({ title, state, detail, href, cta, external = false }: { title: string; state: "on" | "off" | "test"; detail: string; href: string; cta: string; external?: boolean }) {
  const link = "mt-3 inline-block text-sm font-medium text-bronze-strong underline-offset-2 hover:underline";
  return (
    <div className="flex flex-col rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-espresso">{title}</p>
        <Badge tone={state === "on" ? "good" : state === "test" ? "warn" : "neutral"}>{state === "on" ? "Connected" : state === "test" ? "Test mode" : "Not connected"}</Badge>
      </div>
      <p className="mt-1 flex-1 text-sm text-muted">{detail}</p>
      {external ? <a href={href} target="_blank" rel="noreferrer" className={link}>{cta}</a> : <Link href={href} className={link}>{cta}</Link>}
    </div>
  );
}
