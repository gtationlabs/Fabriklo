import type { Metadata } from "next";
import { FooterForm } from "@/components/admin/storefront-forms";
import { PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { getStorefrontConfig } from "@/lib/cms/storefront-settings";
import { getStoreIdentity } from "@/lib/settings/public";

export const metadata: Metadata = { title: "Footer" };

export default async function FooterEditorPage() {
  await requireStaff("cms.edit");
  const [{ footer }, identity] = await Promise.all([getStorefrontConfig(), getStoreIdentity()]);
  return (
    <div>
      <PageHeader title="Footer" description="The dark block at the bottom of every shop page. Social links come from Settings → Social profiles." />
      <FooterForm config={footer} storeName={identity.name} />
    </div>
  );
}
