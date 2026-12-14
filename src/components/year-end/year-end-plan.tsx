"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import { Group, ValueRows } from "@/components/reports/board/report-content";
import { TerritoryBreakdown } from "@/components/year-end/territory-breakdown";
import { useYearEndFormat } from "@/components/year-end/use-year-end-format";
import type { YearEndOverview, YearEndPreview, YearEndTotals } from "@/lib/api/year-end";
import { closeMonthTotal, closingMonth, dayAfter } from "@/lib/year-end/overview";

const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

function Figure({ value, text }: { value: number; text: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <p className="font-semibold text-2xl text-foreground tabular-nums tracking-tight">{value}</p>
      <p className="text-muted-foreground text-sm">{text}</p>
    </div>
  );
}

function Tone({ value, tone }: { value: number; tone: "warning" | "destructive" }) {
  if (value === 0) return <>{value}</>;
  return <span className={tone === "warning" ? "text-warning-soft-foreground" : "text-destructive"}>{value}</span>;
}

/**
 * «Qué hará el sistema al cerrar»: the consequences in the contract's order as
 * groups (never numbered steps), each with its breakdown by territory.
 */
export function YearEndPlan({
  overview,
  preview,
}: {
  overview: YearEndOverview & { year: NonNullable<YearEndOverview["year"]> };
  preview: YearEndPreview;
}) {
  const t = useTranslations("year_end.plan");
  const tB = useTranslations("year_end.breakdown");
  const { day, month } = useYearEndFormat();
  const { year, next_year: next, breakdown } = overview;
  const closing = closingMonth(year);
  const monthName = closing ? month(closing.month) : "";
  const c = preview.close_month_reports;
  const firstDay = dayAfter(year.end_date);

  const others: [string, ReactNode][] = (
    [
      [t("others.membership"), preview.membership_requests],
      [t("others.classValidations"), preview.class_validations],
      [t("others.insurance"), preview.insurance_proofs],
      [t("others.successions"), preview.successions],
    ] satisfies [string, number][]
  ).filter(([, value]) => value > 0);

  const created = (totals: YearEndTotals) =>
    totals.not_opened > 0 ? tB("created", { count: totals.not_opened }) : null;

  return (
    <section aria-labelledby="year-end-plan" className="space-y-3">
      <h2 id="year-end-plan" className="font-semibold text-base text-foreground tracking-tight">
        {t("title")}
      </h2>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="grid gap-4">
          <Group title={t("mom.title", { month: monthName })}>
            <Figure value={preview.active} text={t("mom.text", { date: day(year.end_date) })} />
          </Group>
          <Group title={t("reports.title")}>
            <Figure value={closeMonthTotal(preview)} text={t("reports.text", { month: monthName })} />
            <ValueRows
              rows={[
                [t("reports.withData"), c.with_data + c.generated],
                [t("reports.withoutData"), <Tone key="w" value={c.without_data} tone="warning" />],
                [t("reports.notOpened"), <Tone key="n" value={c.not_opened} tone="warning" />],
                [t("reports.annual", { year: year.label }), preview.annual_to_freeze],
                [t("reports.quarter", { quarter: preview.quarter_to_freeze.quarter }), preview.quarter_to_freeze.count],
                ...(preview.late_earlier > 0
                  ? ([[t("reports.late"), <Tone key="l" value={preview.late_earlier} tone="destructive" />]] as [string, ReactNode][])
                  : []),
              ]}
            />
            <TerritoryBreakdown unions={breakdown} value={(x) => x.enrollments - x.pending_review} note={created} />
          </Group>
          <Group title={t("finance.title")}>
            <Figure value={preview.finance_clubs} text={t("finance.text", { month: monthName })} />
          </Group>
        </div>
        <div className="grid gap-4">
          <Group title={t("enrollments.title")}>
            <Figure
              value={preview.enrollments}
              text={next ? t("enrollments.text", { next: next.label }) : t("enrollments.textNoNext")}
            />
            <ValueRows
              rows={[
                [t("enrollments.active"), preview.active],
                [t("enrollments.pending"), <Tone key="p" value={preview.pending_review} tone="warning" />],
              ]}
            />
            <TerritoryBreakdown unions={breakdown} value={(x) => x.enrollments} />
          </Group>
          <Group title={t("folders.title")}>
            <Figure value={preview.folders} text={t("folders.text")} />
            <ValueRows
              rows={[
                [t("folders.evaluated"), preview.folders - preview.folders_unevaluated],
                [t("folders.unevaluated"), <Tone key="u" value={preview.folders_unevaluated} tone="warning" />],
              ]}
            />
            <TerritoryBreakdown unions={breakdown} value={(x) => x.folders_unevaluated} />
          </Group>
          <Group title={t("investitures.title")}>
            <Figure
              value={preview.investitures}
              text={next ? t("investitures.text", { next: next.label }) : t("investitures.textNoNext")}
            />
            <TerritoryBreakdown unions={breakdown} value={(x) => x.investitures} />
          </Group>
          {others.length > 0 ? (
            <Group title={t("others.title")}>
              <p className="text-muted-foreground text-sm">{t("others.text")}</p>
              <ValueRows rows={others} />
            </Group>
          ) : null}
          {next ? (
            <Group title={t("next.title", { year: next.label })}>
              <p className="text-muted-foreground text-sm">
                {t.rich("next.text", { b, year: next.label, date: day(next.start_date) })}
              </p>
            </Group>
          ) : (
            <Group title={t("next.missingTitle", { date: day(firstDay) })}>
              <p className="text-muted-foreground text-sm">{t("next.missingText")}</p>
            </Group>
          )}
        </div>
      </div>
    </section>
  );
}
