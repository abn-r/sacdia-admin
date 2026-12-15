import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CertificationFollowUp } from "@/components/certifications/certification-follow-up";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { loadCertification, parseCertificationId } from "@/lib/certifications/load-certification";

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("evaluation.certYear.certifications.page");
  return { title: t("title") };
}

/** Certificaciones V2 «Seguimiento por situación» (A3). */
export default async function CertificationDetailPage({ params }: { params: Params }) {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "certifications-list")) {
    return <PageAccessForbidden />;
  }

  const { id } = await params;
  const certificationId = parseCertificationId(id);
  const { program, many } = await loadCertification(certificationId);
  const t = await getTranslations("evaluation.certYear.certifications.page");

  return (
    <CertificationFollowUp
      certification={{
        certification_id: certificationId,
        name: program.name,
        version: program.version,
        modules_count: program.modules.length,
        requirements_count: program.requirements_count,
      }}
      canReview={canViewScreen(user, "certifications-reviews")}
      canWithdraw={canCapability(user, "certifications-list", "withdraw")}
      canConfigure={canViewScreen(user, "catalogs-certifications")}
      {...(many
        ? { breadcrumbs: [{ label: t("title"), href: "/dashboard/certifications" }, { label: program.name }] }
        : {})}
    />
  );
}
