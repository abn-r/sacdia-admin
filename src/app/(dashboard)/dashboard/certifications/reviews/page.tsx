import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CertificationReviewsClient } from "@/components/certifications/certification-reviews-client";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("certification_reviews.page");
  return { title: t("title") };
}

export default async function CertificationReviewsPage() {
  const user = await requireAdminUser();

  if (!canViewScreen(user, "certifications-reviews")) {
    return <PageAccessForbidden />;
  }

  return (
    // The client component owns the header: its finding comes from the trays' counts.
    <CertificationReviewsClient />
  );
}
