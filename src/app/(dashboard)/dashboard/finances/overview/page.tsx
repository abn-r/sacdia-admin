import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAdminUser } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("finances");
  return { title: t("page.title") };
}

/**
 * The consolidated view is the club table of `/dashboard/finances`: the route
 * stays (old links and bookmarks) and redirects there.
 */
export default async function FinancesOverviewPage() {
  await requireAdminUser();
  redirect("/dashboard/finances");
}
