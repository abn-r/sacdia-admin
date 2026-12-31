"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, ArrowRight, CheckCircle2, Globe, Plus, Sparkles, UserPlus } from "lucide-react";

import { useCoordinationField } from "@/components/coordination/coordination-context";
import {
  CoverageBar,
  CoverageLegend,
  useCoordinationDates,
} from "@/components/coordination/coordination-ui";
import { SummaryField, SummaryFieldList } from "@/components/shared/summary-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  coordinators,
  coverageGaps,
  fieldCounts,
  generalSuggestion,
  nextSetupStep,
  personName,
  slotHolder,
  type CoverageCounts,
} from "@/lib/coordination/coverage";

const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

const LINK = "inline-flex items-center gap-1 rounded-sm font-medium text-primary text-sm underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** «Todo el campo: Lucía Paredes, desde 12 ene 2026» or its gap with the action. */
function GeneralLine({ counts }: { counts: CoverageCounts }) {
  const t = useTranslations("coordination.summary");
  const { coverage, manage, actions } = useCoordinationField();
  const { long } = useCoordinationDates();
  const general = coverage.general;

  if (general) {
    const person = (
      <button
        type="button"
        onClick={() => actions.openPerson(general.user.user_id)}
        className="rounded-sm font-semibold text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {personName(general.user)}
      </button>
    );
    const values = { start: long(general.start_date), end: long(general.end_date), person: () => person };
    return (
      <p className="flex items-start gap-2 text-sm text-foreground" data-testid="coordination-general-line">
        <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span>
          {t.rich(general.end_date ? "generalHolderUntil" : "generalHolder", values)}
          {counts.onlyAll > 0 ? ` ${t("generalOnlyAll", { count: counts.onlyAll })}` : null}
        </span>
      </p>
    );
  }

  const scheduled = slotHolder(coverage.assignments, { kind: "GENERAL" });
  if (scheduled) {
    return (
      <p className="flex items-start gap-2 text-sm text-foreground" data-testid="coordination-general-line">
        <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span>{t("generalScheduled", { name: personName(scheduled.user), date: long(scheduled.start_date) })}</span>
      </p>
    );
  }

  const suggestion = generalSuggestion(coverage);
  return (
    <p className="flex items-start gap-2 text-sm text-foreground" data-testid="coordination-general-line">
      <AlertCircle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
      <span>
        {t.rich("generalNobody", { b })}
        {counts.none > 0 ? ` ${t("generalNobodySections", { count: counts.none })}` : null}
        {manage ? (
          <>
            {" "}
            <button
              type="button"
              className={LINK}
              onClick={() => (suggestion ? actions.suggestGeneral() : actions.assign({ slot: { kind: "GENERAL" } }))}
            >
              {suggestion ? t("suggestGeneral") : t("assignGeneral")}
            </button>
          </>
        ) : null}
      </span>
    </p>
  );
}

/** «Dónde falta coordinador cercano»: zone slots with nobody in force, then free districts. */
function Gaps() {
  const t = useTranslations("coordination.summary");
  const { coverage, manage, actions } = useCoordinationField();
  const { short } = useCoordinationDates();
  const gaps = coverageGaps(coverage);

  if (gaps.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-foreground">
        <CheckCircle2 className="size-4 text-success" aria-hidden />
        {t("allCovered")}
      </p>
    );
  }

  return (
    <SummaryFieldList>
      {gaps.map((gap) => {
        const label = gap.kind === "slot" ? `${gap.zone.name} · ${gap.clubTypeName}` : t("gapDistrict", { name: gap.district.name });
        const key = gap.kind === "slot" ? `slot-${gap.zone.zone_id}-${gap.clubTypeId}` : `district-${gap.district.district_id}`;
        const name =
          gap.kind === "slot" && manage ? (
            <button
              type="button"
              className="rounded-sm text-left font-medium text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={() =>
                actions.assign({ slot: { kind: "ZONE", zoneId: gap.zone.zone_id, clubTypeId: gap.clubTypeId } })
              }
            >
              {label}
            </button>
          ) : gap.kind === "district" ? (
            <button
              type="button"
              className="rounded-sm text-left font-medium text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={actions.scrollToFree}
            >
              {label}
            </button>
          ) : (
            <span className="font-medium text-foreground">{label}</span>
          );
        return (
          <li key={key} className="flex items-center justify-between gap-4 py-2 text-sm">
            <span className="min-w-0">{name}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {gap.kind === "slot" && gap.scheduled ? (
                <Badge variant="soft-info">{t("gapScheduled", { date: short(gap.scheduled.start_date, coverage.today) })}</Badge>
              ) : (
                t.rich("gapSections", { count: gap.sections, b })
              )}
            </span>
          </li>
        );
      })}
    </SummaryFieldList>
  );
}

/** «Sin configurar»: only the next step, never a step bar. */
function NextStep({ step }: { step: "zones" | "assign" }) {
  const t = useTranslations("coordination.summary");
  const { coverage, manage, actions } = useCoordinationField();
  const firstGap = step === "assign" ? coverageGaps(coverage).find((gap) => gap.kind === "slot") : undefined;

  let action: ReactNode = null;
  if (manage && step === "zones") {
    action = (
      <Button type="button" size="sm" onClick={() => actions.createZone()}>
        <Plus aria-hidden />
        {t("nextZonesAction")}
      </Button>
    );
  } else if (manage && firstGap?.kind === "slot") {
    action = (
      <Button
        type="button"
        size="sm"
        onClick={() =>
          actions.assign({ slot: { kind: "ZONE", zoneId: firstGap.zone.zone_id, clubTypeId: firstGap.clubTypeId } })
        }
      >
        <UserPlus aria-hidden />
        {t("nextAssignAction", { scope: `${firstGap.zone.name} · ${firstGap.clubTypeName}` })}
      </Button>
    );
  }

  return (
    <div className="flex max-w-3xl gap-3 rounded-xl bg-card p-4 shadow-card" data-testid="coordination-next-step">
      <Sparkles className="mt-0.5 size-4.5 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 space-y-1.5">
        <p className="font-semibold text-foreground text-sm">{t(step === "zones" ? "nextZonesTitle" : "nextAssignTitle")}</p>
        <p className="text-muted-foreground text-sm">
          {step === "zones"
            ? t("nextZonesText", { name: coverage.local_field.name, count: coverage.summary.districts })
            : t("nextAssignText")}
        </p>
        {action ? <div className="pt-1.5">{action}</div> : null}
      </div>
    </div>
  );
}

export function CoordinationFieldSummary({ onShowPeople }: { onShowPeople: () => void }) {
  const t = useTranslations("coordination.summary");
  const { coverage, manage, actions } = useCoordinationField();
  const { long } = useCoordinationDates();
  const counts = fieldCounts(coverage);
  const step = nextSetupStep(coverage);
  const suggestion = generalSuggestion(coverage);
  const name = coverage.local_field.name;
  const barLabel =
    counts.with === 0 && counts.onlyAll === 0
      ? t("barEmpty", { total: counts.total })
      : t("barLabel", { with: counts.with, onlyAll: counts.onlyAll, none: counts.none });

  const lead = { value: t("ofTotal", { with: counts.with, total: counts.total }), text: t(step ? "leadShort" : "leadText") };
  const bar = <CoverageBar counts={counts} ariaLabel={barLabel} />;
  const legend = <CoverageLegend counts={counts} />;

  if (step) {
    return (
      <SummaryField
        variant="single"
        title={t("title", { name })}
        meta={t("unconfigured")}
        lead={lead}
        bar={bar}
        legend={legend}
        foot={
          suggestion && manage ? (
            <>
              <span>{t("setupUnassigned", { count: suggestion.length, name })}</span>
              <button type="button" className={LINK} onClick={actions.suggestGeneral}>
                {t("suggestGeneral")}
              </button>
            </>
          ) : (
            <span>{t("footToday", { date: long(coverage.today) })}</span>
          )
        }
      >
        <NextStep step={step} />
      </SummaryField>
    );
  }

  const people = coordinators(coverage).filter((row) => row.holding.length > 0).length;
  return (
    <SummaryField
      title={t("title", { name })}
      meta={t("today", { date: long(coverage.today) })}
      lead={lead}
      bar={bar}
      legend={legend}
      aside={{ title: t("gapsTitle"), children: <Gaps /> }}
      foot={
        <>
          <span>{t("footPeople", { count: people, name })}</span>
          {suggestion && manage ? (
            <button type="button" className={LINK} onClick={actions.suggestGeneral}>
              {t("footSuggest", { count: suggestion.length })}
            </button>
          ) : (
            <button type="button" className={LINK} onClick={onShowPeople}>
              {t("seePeople")}
              <ArrowRight className="size-3.5" aria-hidden />
            </button>
          )}
        </>
      }
    >
      <GeneralLine counts={counts} />
    </SummaryField>
  );
}

