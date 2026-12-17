import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("queues.classes");
  return { title: t("tabs.instructors") };
}

/**
 * The queue lives as a tab of "Especialidades y clases". Anyone who can review
 * proposals can open that page, so the old address only redirects there.
 */
export default async function HonorInstructorProposalsPage() {
  const user = await requireAdminUser();

  if (!canViewScreen(user, "honor-instructor-proposals") || !canViewScreen(user, "validations-investitures")) {
    return <PageAccessForbidden />;
  }

  redirect("/dashboard/clubs/validations?tab=instructors");
}
