"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { flag, str, type ActionState } from "@/lib/admin/action-state";
import { checkStaff } from "@/lib/auth/staff";
import {
  HOME_SECTION_IDS, STOREFRONT_KEYS, cardConfigSchema, footerConfigSchema, headerConfigSchema, homeConfigSchema,
} from "@/lib/cms/storefront-config";
import { friendlyDbError } from "@/lib/db-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function save<T>(key: string, schema: z.ZodType<T>, raw: unknown, done: string): Promise<ActionState> {
  const auth = await checkStaff("cms.edit");
  if (!auth.ok) return { ok: false, message: auth.message };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the fields and try again." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("admin_update_storefront_setting", { p_key: key, p_value: parsed.data });
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") {
      return { ok: false, message: "The database update for the Frontend Editor is not applied yet. Run `npx supabase db push --linked`, then save again." };
    }
    return { ok: false, message: friendlyDbError(error) };
  }
  // Header, footer and cards appear on every shop page.
  revalidatePath("/", "layout");
  return { ok: true, message: done };
}

export async function saveHeaderConfig(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const labels = fd.getAll("link_label").map(String);
  const hrefs = fd.getAll("link_href").map(String);
  const links = labels.map((label, i) => ({ label: label.trim(), href: (hrefs[i] ?? "").trim() })).filter((l) => l.label || l.href);
  return save(STOREFRONT_KEYS.header, headerConfigSchema, {
    links,
    outlets: { show: flag(fd, "outlets_show"), label: str(fd, "outlets_label"), href: str(fd, "outlets_href") },
    show_search: flag(fd, "show_search"),
  }, "Header saved. The shop shows it now.");
}

export async function saveHomeConfig(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const order = fd.getAll("section_id").map(String);
  const known = new Set<string>(HOME_SECTION_IDS);
  return save(STOREFRONT_KEYS.home, homeConfigSchema, {
    sections: order.filter((id) => known.has(id)).map((id) => ({ id, visible: flag(fd, `visible_${id}`) })),
    featured_title: str(fd, "featured_title"),
    new_title: str(fd, "new_title"),
  }, "Home page saved. The shop shows it now.");
}

export async function saveCardConfig(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return save(STOREFRONT_KEYS.cards, cardConfigSchema, {
    style_code: flag(fd, "style_code"),
    sale_badge: flag(fd, "sale_badge"),
    discount: flag(fd, "discount"),
    colours: flag(fd, "colours"),
    quick_add: flag(fd, "quick_add"),
    wishlist: flag(fd, "wishlist"),
    ratio: str(fd, "ratio"),
  }, "Product cards saved. The shop shows it now.");
}

export async function saveFooterConfig(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return save(STOREFRONT_KEYS.footer, footerConfigSchema, {
    about: str(fd, "about"),
    bottom_note: str(fd, "bottom_note"),
    show_newsletter: flag(fd, "show_newsletter"),
    show_contact: flag(fd, "show_contact"),
  }, "Footer saved. The shop shows it now.");
}
