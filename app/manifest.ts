import type { MetadataRoute } from "next";
import { getStoreIdentity } from "@/lib/settings/public";

/** Web app manifest: home-screen name and the patchwork F icons from public/brand. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const identity = await getStoreIdentity();
  return {
    name: identity.name,
    short_name: identity.name,
    description: identity.tagline || "Everyday clothing for Bangladesh",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
