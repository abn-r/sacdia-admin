"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, Lock } from "lucide-react";

import {
  InsuranceAnnualConfigPanel,
} from "@/components/insurance/insurance-annual-config-panel";
import {
  INSURANCE_CONFIG_HREF,
  InsuranceFieldPriceTable,
} from "@/components/insurance/insurance-field-price-table";
import { ErrorState } from "@/components/shared/error-state";
import { InlineNotice } from "@/components/shared/inline-notice";
import { Button } from "@/components/ui/button";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import type { InsuranceCoverage } from "@/lib/api/insurance-coverage";
import { resolveConfigMode } from "@/lib/insurance/config";

type ConfigViewProps = {
  /** The coverage of the territory; null when it failed to load. */
  coverage: InsuranceCoverage | null;
  loadError?: ErrorStateFromError | null;
  requestedFieldId: number | null;
  canConfigurePaymentInstructions: boolean;
};

export function InsuranceConfigView({
  coverage,
  loadError = null,
  requestedFieldId,
  canConfigurePaymentInstructions,
}: ConfigViewProps) {
  const t = useTranslations("insurance_config");

  if (!coverage) {
    return (
      <ErrorState
        kind={loadError?.kind ?? "error"}
        {...(loadError?.detail ? { detail: loadError.detail } : {})}
        title={t("error.title")}
        retry
      />
    );
  }

  if (!coverage.year) {
    return (
      <InlineNotice>
        <p className="font-medium">{t("noYear.title")}</p>
        <p className="text-muted-foreground">{t("noYear.text")}</p>
      </InlineNotice>
    );
  }

  const mode = resolveConfigMode(
    coverage.viewer,
    requestedFieldId,
    coverage.local_fields.map((field) => field.local_field_id),
  );

  if (mode.kind === "own") {
    return (
      <InsuranceAnnualConfigPanel
        canConfigurePaymentInstructions={canConfigurePaymentInstructions}
      />
    );
  }

  if (mode.kind === "picked") {
    return (
      <div className="space-y-6">
        <Button asChild variant="ghost" className="-ml-2">
          <Link href={INSURANCE_CONFIG_HREF}>
            <ArrowLeft aria-hidden className="size-4" />
            {t("fields.back")}
          </Link>
        </Button>
        <InsuranceAnnualConfigPanel
          key={mode.localFieldId}
          localFieldId={mode.localFieldId}
          canConfigurePaymentInstructions={canConfigurePaymentInstructions}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <InsuranceFieldPriceTable
        fields={coverage.local_fields}
        year={coverage.year}
        mode={mode.kind === "pick" ? "pick" : "read"}
        canConfigurePaymentInstructions={canConfigurePaymentInstructions}
      />
      <p className="flex items-start gap-1.5 text-muted-foreground text-xs">
        <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>
          {mode.kind === "pick" ? t("whoPick") : t("who")}
        </span>
      </p>
    </div>
  );
}
