/**
 * Every outside service the shop can talk to, with its status worked out from
 * the server environment and a few database counts. Pure (no env or DB access)
 * so it can be unit-tested; lib/admin/connections-server.ts feeds it.
 *
 * Secrets are only ever checked for presence here. Values never leave the server.
 */

export type ConnectionGroup = "Payments" | "Messaging" | "Meta (Facebook and Instagram)" | "Analytics" | "AI" | "Delivery" | "Developers";

export type ConnectionState = "connected" | "not_connected";

export type Connection = {
  id: string;
  label: string;
  group: ConnectionGroup;
  description: string;
  /** Where staff manage it. */
  href: string;
  state: ConnectionState;
  /** Running against a sandbox, mock or unverified adapter: no real money or messages. */
  test: boolean;
  /** One short line under the card: what is set, or what is still missing. */
  detail: string;
  /** Server variables still empty. */
  missing: string[];
};

export type ConnectionEnv = Partial<Record<
  | "NODE_ENV" | "SSLCOMMERZ_STORE_ID" | "SSLCOMMERZ_STORE_PASSWORD" | "SSLCOMMERZ_SANDBOX" | "PAYMENTS_ALLOW_MOCK"
  | "BKASH_APP_KEY" | "BKASH_APP_SECRET" | "BKASH_USERNAME" | "BKASH_PASSWORD"
  | "NAGAD_MERCHANT_ID" | "NAGAD_PUBLIC_KEY" | "NAGAD_PRIVATE_KEY"
  | "WHATSAPP_ACCESS_TOKEN" | "WHATSAPP_PHONE_NUMBER_ID" | "SMTP_URL" | "SMS_GATEWAY_URL" | "SMS_API_KEY" | "NOTIFY_ALLOW_MOCK"
  | "NEXT_PUBLIC_META_PIXEL_ID" | "NEXT_PUBLIC_GA4_MEASUREMENT_ID"
  | "META_ADS_ACCESS_TOKEN" | "META_AD_ACCOUNT_ID" | "META_PAGE_ACCESS_TOKEN" | "META_LEAD_FORM_IDS"
  | "FASHN_API_KEY" | "TRYON_ALLOW_MOCK"
  | "PATHAO_WEBHOOK_SECRET" | "STEADFAST_WEBHOOK_SECRET" | "REDX_WEBHOOK_SECRET",
  string
>>;

export type ConnectionFacts = { metaPixelCount: number; activeApiKeys: number };

const missingOf = (env: ConnectionEnv, keys: (keyof ConnectionEnv)[]) => keys.filter((k) => !env[k]);
const mockAllowed = (env: ConnectionEnv, flag: keyof ConnectionEnv) => env[flag] === "true" || env.NODE_ENV !== "production";
const keysLeft = (n: number) => `Keys still needed: ${n}`;

export function describeConnections(env: ConnectionEnv, facts: ConnectionFacts): Connection[] {
  const out: Connection[] = [];

  // Payments
  const ssl = missingOf(env, ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD"]);
  const sslMock = ssl.length > 0 && mockAllowed(env, "PAYMENTS_ALLOW_MOCK");
  out.push({
    id: "sslcommerz", label: "SSLCOMMERZ", group: "Payments", href: "/admin/payment-methods",
    description: "Cards, mobile banking and internet banking at checkout.",
    state: ssl.length === 0 || sslMock ? "connected" : "not_connected",
    test: sslMock || (ssl.length === 0 && env.SSLCOMMERZ_SANDBOX !== "false"),
    detail: ssl.length === 0 ? (env.SSLCOMMERZ_SANDBOX === "false" ? "Live store" : "Sandbox store") : sslMock ? "Labelled practice gateway, no real money" : keysLeft(ssl.length),
    missing: ssl,
  });
  const bkash = missingOf(env, ["BKASH_APP_KEY", "BKASH_APP_SECRET", "BKASH_USERNAME", "BKASH_PASSWORD"]);
  out.push({
    id: "bkash", label: "bKash", group: "Payments", href: "/admin/payment-methods",
    description: "Direct bKash merchant checkout. bKash already works through SSLCOMMERZ.",
    state: "not_connected", test: false,
    detail: bkash.length ? keysLeft(bkash.length) : "Keys saved; checkout support is added next",
    missing: bkash,
  });
  const nagad = missingOf(env, ["NAGAD_MERCHANT_ID", "NAGAD_PUBLIC_KEY", "NAGAD_PRIVATE_KEY"]);
  out.push({
    id: "nagad", label: "Nagad", group: "Payments", href: "/admin/payment-methods",
    description: "Direct Nagad merchant checkout. Nagad already works through SSLCOMMERZ.",
    state: "not_connected", test: false,
    detail: nagad.length ? keysLeft(nagad.length) : "Keys saved; checkout support is added next",
    missing: nagad,
  });

  // Messaging
  const wa = missingOf(env, ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID"]);
  const waMock = wa.length > 0 && mockAllowed(env, "NOTIFY_ALLOW_MOCK");
  out.push({
    id: "whatsapp", label: "WhatsApp Business", group: "Messaging", href: "/admin/marketing/whatsapp",
    description: "Order updates to customers through the WhatsApp Cloud API.",
    state: wa.length === 0 || waMock ? "connected" : "not_connected", test: waMock,
    detail: wa.length === 0 ? "Cloud API number set" : waMock ? "Practice mode, nothing is delivered" : keysLeft(wa.length),
    missing: wa,
  });
  const smtpMock = !env.SMTP_URL && mockAllowed(env, "NOTIFY_ALLOW_MOCK");
  out.push({
    id: "email", label: "Email (SMTP)", group: "Messaging", href: "/admin/marketing/integrations",
    description: "Order emails, password resets and the newsletter.",
    state: env.SMTP_URL || smtpMock ? "connected" : "not_connected", test: smtpMock,
    detail: env.SMTP_URL ? "Mail server set" : smtpMock ? "Practice mode, nothing is delivered" : keysLeft(1),
    missing: env.SMTP_URL ? [] : ["SMTP_URL"],
  });
  const sms = missingOf(env, ["SMS_GATEWAY_URL", "SMS_API_KEY"]);
  const smsMock = sms.length > 0 && mockAllowed(env, "NOTIFY_ALLOW_MOCK");
  out.push({
    id: "sms", label: "SMS gateway", group: "Messaging", href: "/admin/marketing/integrations",
    description: "Order and delivery text messages.",
    state: sms.length === 0 || smsMock ? "connected" : "not_connected", test: smsMock,
    detail: sms.length === 0 ? "Gateway set" : smsMock ? "Practice mode, nothing is delivered" : keysLeft(sms.length),
    missing: sms,
  });

  // Meta
  const pixels = facts.metaPixelCount + (env.NEXT_PUBLIC_META_PIXEL_ID ? 1 : 0);
  out.push({
    id: "meta_pixel", label: "Meta Pixel", group: "Meta (Facebook and Instagram)", href: "/admin/settings/meta-pixels",
    description: "Tracks visits and purchases for Facebook and Instagram ads, after cookie consent.",
    state: pixels > 0 ? "connected" : "not_connected", test: false,
    detail: pixels > 0 ? `${pixels} pixel${pixels === 1 ? "" : "s"} on the shop` : "No Pixel yet",
    missing: pixels > 0 ? [] : ["NEXT_PUBLIC_META_PIXEL_ID"],
  });

  const ads = (["META_ADS_ACCESS_TOKEN", "META_AD_ACCOUNT_ID"] as const).filter((k) => !env[k]);
  out.push({
    id: "meta_ads", label: "Meta Ads", group: "Meta (Facebook and Instagram)", href: "/admin/marketing/meta-ads",
    description: "Read-only campaign spend and results from your ad account.",
    state: ads.length ? "not_connected" : "connected", test: false,
    detail: ads.length ? `${keysLeft(ads.length)} (sample shown)` : "Ad account linked",
    missing: [...ads],
  });
  const leads = (["META_PAGE_ACCESS_TOKEN", "META_LEAD_FORM_IDS"] as const).filter((k) => !env[k]);
  out.push({
    id: "meta_leads", label: "Meta Leads", group: "Meta (Facebook and Instagram)", href: "/admin/marketing/meta-leads",
    description: "People who filled in your Facebook and Instagram lead forms.",
    state: leads.length ? "not_connected" : "connected", test: false,
    detail: leads.length ? `${keysLeft(leads.length)} (sample shown)` : "Lead forms linked",
    missing: [...leads],
  });

  // Analytics
  out.push({
    id: "ga4", label: "Google Analytics 4", group: "Analytics", href: "/admin/marketing/google-analytics",
    description: "Page visits and where shoppers came from, after cookie consent.",
    state: env.NEXT_PUBLIC_GA4_MEASUREMENT_ID ? "connected" : "not_connected", test: false,
    detail: env.NEXT_PUBLIC_GA4_MEASUREMENT_ID ? `Measurement ID ${env.NEXT_PUBLIC_GA4_MEASUREMENT_ID}` : "No measurement ID yet",
    missing: env.NEXT_PUBLIC_GA4_MEASUREMENT_ID ? [] : ["NEXT_PUBLIC_GA4_MEASUREMENT_ID"],
  });

  // AI
  const tryonMock = !env.FASHN_API_KEY && mockAllowed(env, "TRYON_ALLOW_MOCK");
  out.push({
    id: "tryon", label: "AI try-on (FASHN)", group: "AI", href: "/admin/tryon",
    description: "Shoppers upload a photo and see the garment on themselves.",
    state: env.FASHN_API_KEY || tryonMock ? "connected" : "not_connected", test: tryonMock,
    detail: env.FASHN_API_KEY ? "API key set" : tryonMock ? "Demo images, no real try-on" : "No API key yet",
    missing: env.FASHN_API_KEY ? [] : ["FASHN_API_KEY"],
  });

  // Delivery: courier adapters are stubs until checked against a live merchant account, so they stay TEST.
  for (const [id, label, key] of [
    ["pathao", "Pathao courier", "PATHAO_WEBHOOK_SECRET"],
    ["steadfast", "Steadfast courier", "STEADFAST_WEBHOOK_SECRET"],
    ["redx", "RedX courier", "REDX_WEBHOOK_SECRET"],
  ] as const) {
    const on = Boolean(env[key]);
    out.push({
      id, label, group: "Delivery", href: "/admin/courier",
      description: "Delivery status updates arrive by signed webhook.",
      state: on ? "connected" : "not_connected", test: on,
      detail: on ? "Webhook secret set" : keysLeft(1),
      missing: on ? [] : [key],
    });
  }

  // Developers
  out.push({
    id: "api", label: "API and webhooks", group: "Developers", href: "/admin/settings/api",
    description: "Read-only keys for your other tools.",
    state: facts.activeApiKeys > 0 ? "connected" : "not_connected", test: false,
    detail: facts.activeApiKeys > 0 ? `${facts.activeApiKeys} active key${facts.activeApiKeys === 1 ? "" : "s"}` : "No API keys yet",
    missing: [],
  });

  return out;
}

export function summarizeConnections(list: Connection[]) {
  const connected = list.filter((c) => c.state === "connected");
  return { total: list.length, connected: connected.length, live: connected.filter((c) => !c.test).length };
}

export type ConnectionCheck = { id: string; ok: boolean; message: string };

/**
 * Read-only "Check all connections": confirms that every service with keys has
 * well-formed values. It sends nothing to customers or to the services.
 */
export function checkConnections(env: ConnectionEnv, list: Connection[]): ConnectionCheck[] {
  const shape: Record<string, () => string | null> = {
    ga4: () => (/^G-[A-Z0-9]{4,}$/.test(env.NEXT_PUBLIC_GA4_MEASUREMENT_ID ?? "") ? null : "Measurement ID should look like G-XXXXXXX"),
    meta_pixel: () => (!env.NEXT_PUBLIC_META_PIXEL_ID || /^\d{6,20}$/.test(env.NEXT_PUBLIC_META_PIXEL_ID) ? null : "Pixel ID should be digits only"),
    meta_ads: () => (/^(act_)?\d{5,25}$/.test(env.META_AD_ACCOUNT_ID ?? "") ? null : "Ad account ID should be digits (act_ is optional)"),
    meta_leads: () => ((env.META_LEAD_FORM_IDS ?? "").split(",").every((id) => /^\d{5,25}$/.test(id.trim())) ? null : "Lead form IDs should be digits, separated by commas"),
    whatsapp: () => (!env.WHATSAPP_PHONE_NUMBER_ID || /^\d{6,30}$/.test(env.WHATSAPP_PHONE_NUMBER_ID) ? null : "Phone number ID should be digits only"),
    email: () => {
      if (!env.SMTP_URL) return null;
      try {
        const u = new URL(env.SMTP_URL);
        return u.protocol === "smtp:" || u.protocol === "smtps:" ? null : "SMTP_URL should start with smtp:// or smtps://";
      } catch {
        return "SMTP_URL is not a valid address";
      }
    },
    sms: () => {
      if (!env.SMS_GATEWAY_URL) return null;
      try {
        return new URL(env.SMS_GATEWAY_URL).protocol === "https:" ? null : "SMS gateway should use https://";
      } catch {
        return "SMS gateway is not a valid address";
      }
    },
  };
  return list
    .filter((c) => c.state === "connected")
    .map((c) => {
      if (c.test && c.missing.length) return { id: c.id, ok: true, message: "Practice mode works" };
      const problem = shape[c.id]?.() ?? null;
      return problem ? { id: c.id, ok: false, message: problem } : { id: c.id, ok: true, message: "Keys present and well-formed" };
    });
}
