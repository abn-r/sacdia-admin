import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { CertificationHeader } from "@/components/certifications/certification-header";
import { CertificationProgramView } from "@/components/certifications/certification-program";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { Button } from "@/components/ui/button";
import { getCertificationRequirementStats } from "@/lib/api/certifications";
import { errorStateFromError } from "@/lib/api/error-state";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import type { RequirementStats } from "@/lib/certifications/enrollments";
import { loadCertification, parseCertificationId } from "@/lib/certifications/load-certification";

type Params = Promise<{ id: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("evaluation.certYear.certifications.program");
  return { title: t("title") };
}

/** «Ver programa» (A5): module board (B2) and the published requirements (B3). */
export default async function CertificationProgramPage({ params }: { params: Params }) {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "certifications-list")) {
    return <PageAccessForbidden />;
  }

  const { id } = await params;
  const certificationId = parseCertificationId(id);
  const [{ program, many }, statsResult] = await Promise.all([
    loadCertification(certificationId),
    getCertificationRequirementStats(certificationId).then(
      (stats): { stats: RequirementStats; failure: null } => ({ stats, failure: null }),
      (error: unknown) => ({ stats: null, failure: errorStateFromError(error) }),
    ),
  ]);
  const t = await getTranslations("evaluation.certYear.certifications");
  const detailHref = `/dashboard/certifications/${certificationId}`;

  return (
    <div className="space-y-5">
      <CertificationHeader
        name={program.name}
        version={program.version}
        modulesCount={program.modules.length}
        requirementsCount={program.requirements_count}
        canConfigure={canViewScreen(user, "catalogs-certifications")}
        breadcrumbs={[
          ...(many ? [{ label: t("page.title"), href: "/dashboard/certifications" }] : []),
          { label: program.name, href: detailHref },
          { label: t("page.programCrumb") },
        ]}
        actions={
          <Button asChild variant="outline" className="min-h-10 sm:min-h-9">
            <Link href={detailHref}>
              <ArrowLeft aria-hidden />
              {t("program.back")}
            </Link>
          </Button>
        }
      />
      <CertificationProgramView
        program={program}
        stats={statsResult.stats}
        statsFailure={statsResult.failure}
        where={t("where.NONE")}
      />
    </div>
  );
}
