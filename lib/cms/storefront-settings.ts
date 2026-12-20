import "server-only";
import { cache } from "react";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import {
  DEFAULT_CARDS, DEFAULT_FOOTER, DEFAULT_HEADER, DEFAULT_HOME, STOREFRONT_KEYS,
  cardConfigSchema, footerConfigSchema, headerConfigSchema, homeConfigSchema, readConfig, upgradeHomeConfig,
} from "./storefront-config";

/** All Frontend Editor settings in one public read; defaults when unset or unreadable. */
export const getStorefrontConfig = cache(async () => {
  let rows: { key: string; value: unknown }[] = [];
  try {
    const { data } = await createSupabasePublicClient().from("site_settings").select("key, value").in("key", Object.values(STOREFRONT_KEYS));
    rows = (data ?? []) as typeof rows;
  } catch {
    // defaults below
  }
  const v = (k: string) => rows.find((r) => r.key === k)?.value;
  return {
    header: readConfig(headerConfigSchema, v(STOREFRONT_KEYS.header), DEFAULT_HEADER),
    home: readConfig(homeConfigSchema, upgradeHomeConfig(v(STOREFRONT_KEYS.home)), DEFAULT_HOME),
    cards: readConfig(cardConfigSchema, v(STOREFRONT_KEYS.cards), DEFAULT_CARDS),
    footer: readConfig(footerConfigSchema, v(STOREFRONT_KEYS.footer), DEFAULT_FOOTER),
  };
});
