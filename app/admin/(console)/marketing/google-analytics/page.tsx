import type { Metadata } from "next";
import Link from "next/link";
import { ChannelCard } from "@/components/admin/channel-card";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";

export const metadata: Metadata = { title: "Google Analytics" };

export default async function GoogleAnalyticsPage() {
  await requireStaff("marketing.read");
  const id = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || "";
  const valid = /^G-[A-Z0-9]{4,}$/.test(id);
  return (
    <div className="space-y-5">
      <PageHeader title="Google Analytics" description="Google Analytics 4 shows how many people visit, which pages they look at and where they came from. Sales figures from real orders are under Reports." />
      <div className="grid gap-4 md:grid-cols-2" data-testid="ga4-status">
        <ChannelCard title="Measurement ID" state={id ? (valid ? "on" : "test") : "off"} detail={id ? (valid ? `${id} is on the shop.` : `${id} doesn't look like G-XXXXXXX. Check it in Google Analytics.`) : "Not set. Add NEXT_PUBLIC_GA4_MEASUREMENT_ID to the server environment, then redeploy."} href="https://analytics.google.com/" cta="Open Google Analytics" external />
        <ChannelCard title="Sales reports" state="on" detail="Revenue, best sellers, payment methods and districts from your own orders." href="/admin/reports" cta="Open Reports" />
      </div>
      <Card title="What the shop sends">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Page views, with the page and the referring site.</li>
          <li>Nothing until the shopper accepts analytics cookies in the cookie banner.</li>
          <li>IP addresses are anonymised. Names, phone numbers and emails are never sent.</li>
          <li>Campaign tags (utm_source, utm_campaign…) are also saved with each order, so <Link href="/admin/reports" className="text-bronze-strong underline">Reports</Link> and the dashboard can show which campaign brought a sale.</li>
        </ul>
      </Card>
      <Card title="Connect it">
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>In Google Analytics, create a GA4 property and a Web data stream for the shop&apos;s address.</li>
          <li>Copy the Measurement ID (it starts with G-).</li>
          <li>Add it as <code>NEXT_PUBLIC_GA4_MEASUREMENT_ID</code> in Vercel → Settings → Environment Variables, then redeploy.</li>
        </ol>
      </Card>
    </div>
  );
}
