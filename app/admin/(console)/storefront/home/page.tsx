import type { Metadata } from "next";
import { HomeSectionsForm } from "@/components/admin/storefront-forms";
import { PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { getStorefrontConfig } from "@/lib/cms/storefront-settings";

export const metadata: Metadata = { title: "Home page" };

export default async function HomeEditorPage() {
  await requireStaff("cms.edit");
  const { home } = await getStorefrontConfig();
  return (
    <div>
      <PageHeader title="Home page" description="Which sections the home page shows, and in what order." />
      <HomeSectionsForm config={home} />
    </div>
  );
}
