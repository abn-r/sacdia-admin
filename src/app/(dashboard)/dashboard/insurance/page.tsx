import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { CoverageView, type CoverageGrouping } from "@/components/insurance/coverage-view";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getApiErrorCode } from "@/lib/api/action-error";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  getInsuranceCoverage,
  type InsuranceCoverage,
} from "@/lib/api/insurance-coverage";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { parseLocalFieldParam } from "@/lib/insurance/config";
import { clubCoverageHref } from "@/lib/insurance/coverage";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** API codes that mean «this actor has no territory to read», not a failure. */
const SCOPE_CODES = new Set(["INSURANCE_COVERAGE_SCOPE_FORBIDDEN", "ADMIN_USER_SCOPE_MISSING"]);

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("insurance_coverage.page");
  return { title: t("metaTitle") };
}

export default async function InsuranceCoveragePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireAdminUser();
  const t = await getTranslations("insurance_coverage");
  const params = await searchParams;

  const restricted = (description: string) => (
    <div className="space-y-6">
      <PageHeader title={t("page.title")} />
      <Alert variant="destructive">
        <AlertTitle>{t("gate.forbiddenTitle")}</AlertTitle>
        <AlertDescription>{description}</AlertDescription>
      </Alert>
    </div>
  );

  if (!canViewScreen(user, "insurance-by-section")) {
    return restricted(t("gate.forbiddenDescription"));
  }

  // Links of the old «Por sección» screen (`?club=&section=`) open the club.
  const legacyClub = parseLocalFieldParam(params.club);
  if (legacyClub !== null) {
    redirect(clubCoverageHref(legacyClub));
  }

  const view: CoverageGrouping = params.view === "field" ? "field" : "club";
  const fieldId = parseLocalFieldParam(params.local_field_id);

  let coverage: InsuranceCoverage;
  try {
    coverage = await getInsuranceCoverage();
  } catch (error) {
    if (SCOPE_CODES.has(getApiErrorCode(error) ?? "")) {
      return restricted(t("gate.scopeDescription"));
    }
    const { kind, detail } = errorStateFromError(error);
    return (
      <div className="space-y-6">
        <PageHeader title={t("page.title")} description={t("finding.error")} />
        <ErrorState
          kind={kind}
          detail={detail}
          variant="inline"
          title={t("error.title")}
          retry
        />
      </div>
    );
  }

  return (
    <CoverageView
      coverage={coverage}
      initialFieldId={fieldId}
      initialView={view}
      canReviewOrders={canCapability(user, "payment-orders", "orders")}
    />
  );
}
