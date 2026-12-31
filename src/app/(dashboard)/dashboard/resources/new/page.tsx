import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { UploadSheet } from "@/components/resources/upload-sheet";
import { requireAdminUser } from "@/lib/auth/session";
import { loadUploadSheet } from "@/lib/resources/page-data";
import ResourcesPage from "../page";

/**
 * Direct load / refresh of /resources/new: the library renders underneath and
 * «Subir recurso» opens as the same sheet the intercepted route shows.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ops.resources.upload");
  return { title: t("title") };
}

export default async function NewResourcePage() {
  const user = await requireAdminUser();
  const data = await loadUploadSheet(user);
  if (!data) redirect("/dashboard/resources");

  return (
    <>
      <ResourcesPage searchParams={Promise.resolve({})} />
      <UploadSheet {...data} dismissHref="/dashboard/resources" />
    </>
  );
}
