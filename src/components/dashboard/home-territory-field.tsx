import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import {
  BarLegend,
  StackedBar,
  SummaryField,
  type BarSegment,
} from "@/components/shared/summary-field";
import { HomeFieldLine, HomeFieldLines } from "@/components/dashboard/home-field-lines";
import type { OperationsDashboardChild, OperationsDashboardData } from "@/lib/api/operations-dashboard";
import {
  clubsOf,
  homeChildLevel,
  rankChildrenByGap,
  rankClubs,
  type GapReason,
} from "@/lib/dashboard/operations-home";

/** Anchor of the territory table, the target of the field's foot link. */
export const HOME_TERRITORY_ANCHOR = "home-territory";

const linkClass =
  "inline-flex min-h-10 items-center gap-1.5 rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50";

function JumpLink({ children }: { children: React.ReactNode }) {
  return (
    <a href={`#${HOME_TERRITORY_ANCHOR}`} className={linkClass}>
      {children}
      <ArrowDown className="size-4" aria-hidden />
    </a>
  );
}

/** «informes 84,4 %» · «3 clubes no operativos». */
export function useGapReasonText() {
  const t = useTranslations("dashboardHub.home.territory");
  const format = useFormatter();
  return (reasons: readonly GapReason[]) =>
    reasons
      .map((reason) =>
        reason.kind === "reports"
          ? t("reasonReports", {
              pct: format.number(reason.coveragePct / 100, { style: "percent", maximumFractionDigits: 1 }),
            })
          : t("reasonNonOperational", { count: reason.count }),
      )
      .join(" · ");
}

export type HomeTerritoryFieldProps = {
  data: OperationsDashboardData;
  variant: "wide" | "narrow";
  /** Scope named mid-sentence («todo el sistema», «Unión Cordillera»). */
  scopeName: string;
  /** Month of the reports («noviembre»), `null` before the first closed month. */
  monthLabel: string | null;
  /** Inicio of a child, one level down. */
  drillHref: (child: OperationsDashboardChild) => string;
};

/** «Territorio»: how many children are below the gap rule, one bar segment per child. */
export function HomeTerritoryField({ data, variant, scopeName, monthLabel, drillHref }: HomeTerritoryFieldProps) {
  const t = useTranslations("dashboardHub.home.territory");
  const format = useFormatter();
  const gapText = useGapReasonText();
  const level = homeChildLevel(data.meta.scope);
  const hasMonth = monthLabel !== null;
  const ranked = rankChildrenByGap(data.children, hasMonth);
  const gaps = ranked.filter((entry) => entry.gap.hasGap);
  const noClubs = ranked.filter((entry) => entry.gap.noClubs).length;
  const upToDate = ranked.length - gaps.length - noClubs;
  const word = t("childrenWord", { level });
  const total = ranked.length;
  const summary = data.summary;

  const segments: BarSegment[] = ranked.map((entry) => ({
    key: String(entry.child.id),
    label: entry.child.name,
    value: 1,
    tone: entry.gap.hasGap ? "gap" : entry.gap.noClubs ? "track" : "none",
  }));
  const bar = (
    <StackedBar segments={segments} ariaLabel={t("barLabel", { gaps: gaps.length, total, word })} />
  );
  const coverage = summary.monthly_reports.coverage_pct;
  const figures = (
    <ul aria-label={t("figuresLabel")} className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
      <li>
        {hasMonth ? t("reportsOf", { month: monthLabel }) : t("reportsNoMonth")}{" "}
        <span className="font-semibold text-foreground tabular-nums">
          {hasMonth && coverage !== null
            ? format.number(coverage / 100, { style: "percent", maximumFractionDigits: 1 })
            : "—"}
        </span>
      </li>
      <li>
        {t("operationalClubs")}{" "}
        <span className="font-semibold text-foreground tabular-nums">
          {t("valueOf", { value: summary.operations.operational_clubs, total: clubsOf(summary) })}
        </span>
      </li>
    </ul>
  );
  const lead = {
    value: t("leadValue", { gaps: gaps.length, total }),
    text: hasMonth ? t("leadText", { word, month: monthLabel }) : t("leadTextNoMonth", { word }),
  };

  if (variant === "narrow") {
    return (
      <SummaryField
        variant="narrow"
        stretch
        title={t("title")}
        meta={scopeName}
        lead={{ value: lead.value, text: t("leadTextNoMonth", { word }) }}
        bar={bar}
        foot={<JumpLink>{t("seeChildren", { word })}</JumpLink>}
      >
        {figures}
      </SummaryField>
    );
  }

  return (
    <SummaryField
      variant="wide"
      stretch
      title={t("title")}
      meta={t("metaOf", { children: t("childrenCount", { level, count: total }), scope: scopeName })}
      lead={lead}
      bar={bar}
      legend={
        <div className="space-y-2">
          <BarLegend
            items={[
              { key: "gap", label: t("withGap"), value: format.number(gaps.length), tone: "gap" },
              { key: "ok", label: t("upToDate"), value: format.number(upToDate), tone: "none" },
              ...(noClubs > 0
                ? [{ key: "noClubs", label: t("noClubs"), value: format.number(noClubs), tone: "track" as const }]
                : []),
            ]}
          />
          {figures}
        </div>
      }
      lines={
        gaps.length > 0
          ? {
              title: t("linesTitle"),
              children: (
                <HomeFieldLines>
                  {gaps.slice(0, 4).map(({ child, gap }) => (
                    <HomeFieldLine
                      key={child.id}
                      label={
                        <Link
                          href={drillHref(child)}
                          className="inline-flex min-h-10 items-center rounded-sm outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        >
                          {child.name}
                        </Link>
                      }
                      value={gapText(gap.reasons)}
                    />
                  ))}
                </HomeFieldLines>
              ),
            }
          : {
              title: t("clearTitle"),
              children: <p className="text-sm text-muted-foreground">{t("clearText", { level })}</p>,
            }
      }
      foot={<span>{t("rule")}</span>}
    />
  );
}

export type HomeClubsFieldProps = {
  data: OperationsDashboardData;
  /** Dispatch: «Mis clubes»; supervise (drilled into a field): «Clubes». */
  supervise?: boolean;
  scopeName: string;
  hasMonth: boolean;
};

/** «Mis clubes»: clubs up to date, missing a report, or not operating. */
export function HomeClubsField({ data, supervise = false, scopeName, hasMonth }: HomeClubsFieldProps) {
  const t = useTranslations("dashboardHub.home.clubsField");
  const tTerritory = useTranslations("dashboardHub.home.territory");
  const format = useFormatter();
  const ranked = rankClubs(data.children, hasMonth);
  const count = (state: (typeof ranked)[number]["state"]) => ranked.filter((entry) => entry.state === state).length;
  const ok = count("ok");
  const missing = count("missingReport");
  const nonOperational = count("nonOperational");
  const need = ranked.filter((entry) => entry.state !== "ok");
  const segments: BarSegment[] = [
    { key: "ok", label: t("ok"), value: ok, tone: "ramp-2" },
    { key: "missing", label: t("missing"), value: missing, tone: "gap" },
    { key: "nonOperational", label: t("nonOperational"), value: nonOperational, tone: "none" },
  ];

  return (
    <SummaryField
      variant="narrow"
      stretch
      title={supervise ? t("superviseTitle") : t("title")}
      meta={scopeName}
      lead={{ value: tTerritory("valueOf", { value: ok, total: ranked.length }), text: t("leadText") }}
      bar={<StackedBar segments={segments} ariaLabel={t("barLabel", { ok, missing, nonOperational })} />}
      legend={<BarLegend items={segments.map((segment) => ({ ...segment, value: format.number(segment.value) }))} />}
      foot={<JumpLink>{t("seeAll", { count: ranked.length })}</JumpLink>}
    >
      {need.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">
            {need.length > 4 ? t("linesTitleMore", { count: need.length - 4 }) : t("linesTitle")}
          </h3>
          <HomeFieldLines>
            {need.slice(0, 4).map(({ club, state }) => (
              <HomeFieldLine
                key={club.id}
                label={club.name}
                value={
                  state === "nonOperational"
                    ? t("lineNonOperational")
                    : t("lineReports", {
                        sent: club.monthly_reports.submitted_sections,
                        expected: club.monthly_reports.expected_sections,
                      })
                }
              />
            ))}
          </HomeFieldLines>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("clearText")}</p>
      )}
    </SummaryField>
  );
}

/** «Mis secciones» (coordinator): sections that sent the month's report. */
export function HomeSectionsField({ data, monthLabel }: { data: OperationsDashboardData; monthLabel: string | null }) {
  const t = useTranslations("dashboardHub.home.sectionsField");
  const tTerritory = useTranslations("dashboardHub.home.territory");
  const format = useFormatter();
  const reports = data.summary.monthly_reports;
  const expected = reports.expected_sections;
  const sent = reports.submitted_sections;
  const late = monthLabel === null ? [] : data.children.filter((club) => club.monthly_reports.missing_sections > 0);
  const segments: BarSegment[] = [
    { key: "with", label: t("withReport"), value: sent, tone: "ramp-2" },
    { key: "without", label: t("withoutReport"), value: Math.max(0, expected - sent), tone: "gap" },
  ];

  return (
    <SummaryField
      variant="narrow"
      stretch
      title={t("title")}
      meta={t("meta", { count: data.children.length })}
      lead={{
        value: tTerritory("valueOf", { value: sent, total: expected }),
        text: monthLabel ? t("leadText", { month: monthLabel }) : t("leadTextNoMonth"),
      }}
      bar={<StackedBar segments={segments} ariaLabel={t("barLabel", { sent, expected })} />}
      legend={<BarLegend items={segments.map((segment) => ({ ...segment, value: format.number(segment.value) }))} />}
      foot={<JumpLink>{t("seeAll")}</JumpLink>}
    >
      {late.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">{t("linesTitle")}</h3>
          <HomeFieldLines>
            {late.slice(0, 4).map((club) => (
              <HomeFieldLine
                key={club.id}
                label={club.name}
                value={t("line", {
                  sent: club.monthly_reports.submitted_sections,
                  expected: club.monthly_reports.expected_sections,
                })}
              />
            ))}
          </HomeFieldLines>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("clearText")}</p>
      )}
    </SummaryField>
  );
}
