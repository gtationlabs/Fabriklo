import "server-only";
import { getMetaPixelIds } from "@/lib/settings/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { describeConnections, type ConnectionEnv } from "./connections";

/** Only the variables the connections registry looks at (presence checks; values stay on the server). */
export function connectionEnv(): ConnectionEnv {
  return process.env as ConnectionEnv;
}

export async function loadConnections() {
  const supabase = await createSupabaseServerClient();
  const [pixelIds, { data: keys }] = await Promise.all([
    getMetaPixelIds(),
    supabase.from("api_keys").select("id, expires_at").is("revoked_at", null),
  ]);
  const now = Date.now();
  const activeApiKeys = ((keys ?? []) as { expires_at: string | null }[]).filter((k) => !k.expires_at || Date.parse(k.expires_at) > now).length;
  return describeConnections(connectionEnv(), { metaPixelCount: pixelIds.length, activeApiKeys });
}
