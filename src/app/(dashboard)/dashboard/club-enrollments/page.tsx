import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { ClubEnrollmentReviewQueue } from "@/components/club-enrollments/club-enrollment-review-queue";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { listLocalFieldsForTerritory } from "@/lib/auth/territory-scope";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("club_enrollments.page");
  return { title: t("title") };
}

export default async function ClubEnrollmentsReviewPage() {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "club-enrollments-review")) {
    return <PageAccessForbidden />;
  }

  const t = await getTranslations("club_enrollments.page");

  // Only fields of the viewer's territory: the catalog holds other people's too.
  const localFields = await listLocalFieldsForTerritory(user).catch(() => []);

  return (
    <ClubEnrollmentReviewQueue
      title={t("title")}
      description={t("description")}
      localFields={localFields}
    />
  );
}
