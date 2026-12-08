import type { Permission } from "@/lib/auth/permissions";

export type SettingsNavIcon =
  | "overview" | "profile" | "account" | "security" | "store" | "invoice" | "appearance" | "notifications" | "social"
  | "marketing" | "campaigns" | "newsletter" | "automations" | "integrations" | "payments" | "tryon" | "courier"
  | "pixels" | "api";

export type SettingsNavItem = { href: string; label: string; icon: SettingsNavIcon; group: string; permission: Permission | null; keywords: string; description?: string; badge?: string };

/**
 * The inner Settings menu. An empty group renders without a heading (the
 * General block at the top). Some entries link into admin pages that live
 * outside /admin/settings instead of duplicating them.
 */
export const SETTINGS_NAV: SettingsNavItem[] = [
  { href: "/admin/settings", description: "Payments, messaging, analytics, delivery and the other services the shop is connected to, plus your own preferences.", label: "Overview", icon: "overview", group: "", permission: null, keywords: "connections status integrations check" },
  { href: "/admin/settings/appearance", description: "How the dashboard looks for you. Saved on this browser only, so each person and device can choose their own.", label: "Appearance", icon: "appearance", group: "", permission: null, keywords: "sidebar icons text size larger dashboard look" },
  { href: "/admin/settings/security", description: "Two-step login, your password and the devices signed in to your account.", label: "Login security", icon: "security", group: "", permission: null, keywords: "mfa two step factor authenticator sessions sign out devices password" },
  { href: "/admin/settings/notifications", description: "Order confirmations, shipping updates and other messages sent to customers.", label: "Notifications", icon: "notifications", group: "", permission: "marketing.read", keywords: "email sms whatsapp templates outbox order confirmation alerts" },
  { href: "/admin/settings/profile", description: "Your name, photo and contact details as the team sees them.", label: "Profile", icon: "profile", group: "Account", permission: null, keywords: "name avatar photo picture job title phone language" },
  { href: "/admin/settings/account", description: "Your sign-in email, password and what your role allows.", label: "Account", icon: "account", group: "Account", permission: null, keywords: "email password role permissions" },
  { href: "/admin/settings/store", description: "The shop's name, tagline, language and contact details.", label: "Store details", icon: "store", group: "Store", permission: "settings.manage", keywords: "name brand tagline locale contact email phone address hours" },
  { href: "/admin/settings/invoice", description: "What prints on invoices and packing slips.", label: "Invoice & packing slip", icon: "invoice", group: "Store", permission: "settings.manage", keywords: "receipt invoice packing slip bin vat print return policy" },
  { href: "/admin/settings/social", description: "The shop's social pages, shown as icons in the footer.", label: "Social profiles", icon: "social", group: "Store", permission: "settings.manage", keywords: "facebook instagram tiktok youtube whatsapp links footer" },
  { href: "/admin/marketing", label: "Marketing overview", icon: "marketing", group: "Marketing", permission: "marketing.read", keywords: "marketing summary subscribers attribution" },
  { href: "/admin/marketing/campaigns", label: "Campaigns", icon: "campaigns", group: "Marketing", permission: "marketing.read", keywords: "campaign broadcast segment utm" },
  { href: "/admin/marketing/newsletter", label: "Newsletter", icon: "newsletter", group: "Marketing", permission: "marketing.read", keywords: "newsletter subscribers email list" },
  { href: "/admin/marketing/rules", label: "Automations", icon: "automations", group: "Marketing", permission: "marketing.read", keywords: "automation rules abandoned cart webhook workflow" },
  { href: "/admin/marketing/social", label: "Social overview", icon: "social", group: "Marketing", permission: "marketing.read", keywords: "social facebook instagram tiktok channels overview" },
  { href: "/admin/marketing/meta-ads", label: "Meta Ads", icon: "pixels", group: "Marketing", permission: "marketing.read", keywords: "facebook instagram ads campaigns spend roas" },
  { href: "/admin/marketing/meta-leads", label: "Meta Leads", icon: "pixels", group: "Marketing", permission: "marketing.read", keywords: "facebook instagram lead form leads" },
  { href: "/admin/marketing/whatsapp", label: "WhatsApp", icon: "notifications", group: "Marketing", permission: "marketing.read", keywords: "whatsapp chat templates cloud api alerts" },
  { href: "/admin/marketing/google-analytics", label: "Google Analytics", icon: "integrations", group: "Marketing", permission: "marketing.read", keywords: "ga4 google analytics measurement id visits" },
  { href: "/admin/marketing/integrations", label: "Integrations", icon: "integrations", group: "Integrations", permission: "integrations.read", keywords: "smtp sms whatsapp ga4 google analytics providers" },
  { href: "/admin/payment-methods", label: "Payment gateways", icon: "payments", group: "Integrations", permission: "settings.manage", keywords: "sslcommerz cod cash on delivery bkash nagad card" },
  { href: "/admin/settings/ai", description: "What AI does in the shop, which service runs it and how much it was used.", label: "AI features", icon: "tryon", group: "Integrations", permission: "tryon.manage", keywords: "ai fashn try on usage credits" },
  { href: "/admin/tryon", label: "AI try-on", icon: "tryon", group: "Integrations", permission: "tryon.manage", keywords: "fashn virtual try on ai" },
  { href: "/admin/courier", label: "Couriers", icon: "courier", group: "Integrations", permission: "settings.manage", keywords: "pathao steadfast redx delivery courier webhook" },
  { href: "/admin/settings/meta-pixels", description: "Facebook and Instagram pixels loaded on the shop after cookie consent.", label: "Meta Pixels & Datasets", icon: "pixels", group: "Integrations", permission: "integrations.read", keywords: "facebook pixel meta dataset tracking ads" },
  { href: "/admin/settings/api", description: "Keys for your other tools and webhooks that tell them when something happens.", label: "API & Webhooks", icon: "api", group: "Integrations", permission: "integrations.read", keywords: "api key token webhook developer" },
];

export function visibleSettingsNav(perms: readonly string[]) {
  return SETTINGS_NAV.filter((i) => i.permission === null || perms.includes(i.permission));
}
