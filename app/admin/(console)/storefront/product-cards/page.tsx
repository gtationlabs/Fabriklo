import type { Metadata } from "next";
import { CardOptionsForm } from "@/components/admin/storefront-forms";
import { PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { getStorefrontConfig } from "@/lib/cms/storefront-settings";

export const metadata: Metadata = { title: "Product cards" };

export default async function ProductCardsEditorPage() {
  await requireStaff("cms.edit");
  const { cards } = await getStorefrontConfig();
  return (
    <div>
      <PageHeader title="Product cards" description="How each product looks in lists across the shop." />
      <CardOptionsForm config={cards} />
    </div>
  );
}
