import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { ClubCoverageView } from "@/components/insurance/club-coverage-view";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  getClubInsuranceOverview,
  getInsuranceCoverage,
  type ClubInsuranceOverview,
  type InsuranceCoverageViewer,
} from "@/lib/api/insurance-coverage";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { parseLocalFieldParam } from "@/lib/insurance/config";
import { INSURANCE_COVERAGE_HREF } from "@/lib/insurance/coverage";

type Params = Promise<{ clubId: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("insurance_coverage.page");
  return { title: t("metaTitle") };
}

export default async function ClubInsuranceCoveragePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const user = await requireAdminUser();
  const t = await getTranslations("insurance_coverage");
  const { clubId: rawClubId } = await params;
  const search = await searchParams;
  const crumbs = [
    { label: t("page.crumbCoverage"), href: INSURANCE_COVERAGE_HREF },
    { label: t("club.crumbFallback") },
  ];

  if (!canViewScreen(user, "insurance-by-section")) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("page.title")} breadcrumbs={crumbs} />
        <Alert variant="destructive">
          <AlertTitle>{t("gate.forbiddenTitle")}</AlertTitle>
          <AlertDescription>{t("gate.forbiddenDescription")}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const backToClubs = (
    <Button asChild variant="outline">
      <Link href={INSURANCE_COVERAGE_HREF}>{t("club.backToClubs")}</Link>
    </Button>
  );
  const outside = (kind: "forbidden" | "notFound") => (
    <div className="space-y-6">
      <PageHeader breadcrumbs={crumbs} />
      <ErrorState
        kind={kind}
        title={kind === "forbidden" ? t("club.forbiddenTitle") : t("club.notFoundTitle")}
        description={t("club.outsideText")}
        actions={backToClubs}
      />
    </div>
  );

  const clubId = parseLocalFieldParam(rawClubId);
  if (clubId === null) return outside("notFound");

  let overview: ClubInsuranceOverview;
  try {
    overview = await getClubInsuranceOverview(clubId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return outside("notFound");
    if (error instanceof ApiError && error.status === 403) return outside("forbidden");
    const { kind, detail } = errorStateFromError(error);
    return (
      <div className="space-y-6">
        <PageHeader title={t("club.loadErrorTitle")} breadcrumbs={crumbs} />
        <ErrorState kind={kind} detail={detail} variant="inline" retry />
      </div>
    );
  }

  // B2 carries no viewer: ask B1 only when a section lacks a price, to know
  // whether this actor may open Configuración for the club's field.
  let viewer: InsuranceCoverageViewer | null = null;
  if (overview.year && overview.sections.some((section) => section.cycle === null)) {
    viewer = await getInsuranceCoverage(overview.club.local_field.local_field_id)
      .then((coverage) => coverage.viewer)
      .catch(() => null);
  }

  const person = typeof search.person === "string" && search.person ? search.person : null;

  return (
    <ClubCoverageView
      overview={overview}
      viewer={viewer}
      canReviewOrders={canCapability(user, "payment-orders", "orders")}
      initialPersonId={person}
    />
  );
}
