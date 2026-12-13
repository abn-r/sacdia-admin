import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { InsuranceConfigView } from "@/components/insurance/insurance-config-view";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  getInsuranceCoverage,
  type InsuranceCoverage,
} from "@/lib/api/insurance-coverage";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { resolvePaymentInstructionsAccess } from "@/lib/payment-orders/instructions-access";
import {
  parseLocalFieldParam,
  resolveConfigMode,
} from "@/lib/insurance/config";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("insurance_config.page");
  return { title: t("metaTitle") };
}

export default async function InsuranceConfigPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireAdminUser();
  const t = await getTranslations("insurance_config");
  const crumbs = [
    { label: t("page.crumbInsurance") },
    { label: t("page.crumbConfig") },
  ];

  if (!canViewScreen(user, "insurance-config")) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("page.metaTitle")} breadcrumbs={crumbs} />
        <Alert variant="destructive">
          <AlertTitle>{t("gate.forbiddenTitle")}</AlertTitle>
          <AlertDescription>{t("gate.forbiddenDescription")}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const params = await searchParams;
  const requestedFieldId = parseLocalFieldParam(params.local_field_id);
  // Capability plus territory: the link to edit them only for who can save.
  const canConfigurePaymentInstructions = resolvePaymentInstructionsAccess(user).canConfigure;

  let coverage: InsuranceCoverage | null = null;
  let loadError: ReturnType<typeof errorStateFromError> | null = null;
  try {
    coverage = await getInsuranceCoverage();
  } catch (error) {
    loadError = errorStateFromError(error);
  }

  let title = t("page.metaTitle");
  let description: string | undefined;
  if (coverage?.year) {
    title = t("page.title", { year: coverage.year.label });
    const mode = resolveConfigMode(
      coverage.viewer,
      requestedFieldId,
      coverage.local_fields.map((field) => field.local_field_id),
    );
    if (mode.kind === "own") {
      const own =
        coverage.local_fields.length === 1 ? coverage.local_fields[0] : null;
      description = own
        ? t("page.descriptionField", { field: own.name })
        : t("page.descriptionOwn");
    } else if (mode.kind === "picked") {
      const picked = coverage.local_fields.find(
        (field) => field.local_field_id === mode.localFieldId,
      );
      description = t("page.descriptionField", { field: picked?.name ?? "" });
    } else if (mode.kind === "pick") {
      description = t("page.descriptionPick");
    } else {
      description = t("page.descriptionRead");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        breadcrumbs={crumbs}
        {...(description ? { description } : {})}
      />
      <InsuranceConfigView
        coverage={coverage}
        loadError={loadError}
        requestedFieldId={requestedFieldId}
        canConfigurePaymentInstructions={canConfigurePaymentInstructions}
      />
    </div>
  );
}
