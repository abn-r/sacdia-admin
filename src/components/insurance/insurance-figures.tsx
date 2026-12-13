"use client";

import { useTranslations } from "next-intl";

import { KpiStrip, KpiStripItem } from "@/components/shared/kpi-strip";
import type { InsuranceCounts } from "@/lib/api/insurance-coverage";
import { figuresOf } from "@/lib/insurance/coverage";

/** «En trámite» broken down: waiting payment, in review, rejected. */
export function useProcessBreakdown() {
  const t = useTranslations("insurance_coverage.figures");
  return (counts: InsuranceCounts, long = false): string[] =>
    [
      counts.in_order ? t("inOrder", { count: counts.in_order }) : null,
      counts.in_review ? t("inReview", { count: counts.in_review }) : null,
      counts.proof_rejected
        ? t(long ? "rejectedLong" : "rejected", { count: counts.proof_rejected })
        : null,
    ].filter((part): part is string => part !== null);
}

/**
 * The four figures of a territory or a club: «Con seguro x de y» leads, then
 * Sin seguro, En trámite with its breakdown and Seguros libres.
 */
export function InsuranceFigures({
  counts,
  label,
  coveredSub,
  nobody,
}: {
  counts: InsuranceCounts;
  /** Accessible name of the strip. */
  label: string;
  /** Line under «Con seguro» when somebody is registered. */
  coveredSub: string;
  /** Line under «Con seguro» when nobody is. */
  nobody: string;
}) {
  const t = useTranslations("insurance_coverage.figures");
  const breakdown = useProcessBreakdown();
  const f = figuresOf(counts);
  return (
    <KpiStrip aria-label={label}>
      <KpiStripItem
        data-kpi="covered"
        label={t("covered")}
        value={f.covered}
        unit={t("coveredOf", { total: f.total })}
        subline={f.total ? coveredSub : nobody}
        emphasis
      />
      <KpiStripItem
        data-kpi="uninsured"
        label={t("uninsured")}
        value={f.uninsured}
        subline={f.uninsured ? t("uninsuredSub") : t("none")}
      />
      <KpiStripItem
        data-kpi="process"
        label={t("process")}
        value={f.process}
        subline={breakdown(counts).join(" · ") || t("processNone")}
      />
      <KpiStripItem
        data-kpi="free"
        label={t("free")}
        value={f.free}
        subline={f.free ? t("freeSub") : t("freeNone")}
      />
    </KpiStrip>
  );
}
