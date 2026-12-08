"use client";

import type { ReactNode } from "react";
import { AlertCircle, Check, Clock, Inbox, Lock, Minus, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PeriodicReportStatusBadge } from "@/components/periodic-reports/report-status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { KpiStrip, KpiStripItem } from "@/components/shared/kpi-strip";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import { UserAvatar } from "@/components/users/user-avatar";
import type {
  PeriodicComputedBase,
  ReportDirectivaMember,
  ReportMonthlyText,
  ReportYearMonth,
} from "@/lib/api/reports";
import { useRoleLabel } from "@/lib/auth/role-labels";
import {
  localeToBcp47,
  todayInDisplayZone,
  useFormatCurrency,
  useFormatDate,
  useFormatDateTime,
  useFormatNumber,
} from "@/lib/format-locale";
import { periodMonthStates, type PeriodMonth } from "@/lib/periodic-reports/period-months";
import { cn } from "@/lib/utils";

const capitalize = (value: string, locale: string) =>
  value.charAt(0).toLocaleUpperCase(locale) + value.slice(1);

/** "Julio a septiembre de 2026" / "Febrero de 2026 a enero de 2027". */
export function usePeriodRange() {
  const t = useTranslations("periodicReports.document");
  const locale = useLocale();
  const monthName = new Intl.DateTimeFormat(localeToBcp47(locale), { month: "long", timeZone: "UTC" });
  const name = (item: ReportYearMonth) => monthName.format(new Date(Date.UTC(item.year, item.month - 1, 1)));
  return (months: ReportYearMonth[]): string | null => {
    const first = months[0];
    const last = months.at(-1);
    if (!first || !last) return null;
    const label =
      first.year === last.year
        ? t("periodRange", { start: name(first), end: name(last), year: first.year })
        : t("periodRangeYears", {
            start: name(first),
            startYear: first.year,
            end: name(last),
            endYear: last.year,
          });
    return capitalize(label, locale);
  };
}

/** Title with the state beside it, the period, section and club below, actions on the right. */
export function PeriodicReportHero({
  title,
  status,
  period,
  club,
  section = null,
  actions,
}: {
  title: string;
  status: string;
  period: string | null;
  club: string | null;
  /** The club section the report belongs to. */
  section?: { name: string; logoSrc: string | null } | null;
  actions: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="font-semibold text-2xl text-foreground tracking-tight">{title}</h1>
          <PeriodicReportStatusBadge status={status} size="sm" />
        </div>
        <p className="flex flex-wrap items-center gap-x-3 text-muted-foreground text-sm">
          {section ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <LogoMark src={section.logoSrc} size={16} />
              {section.name}
            </span>
          ) : null}
          {period ? <span>{period}</span> : null}
          {club ? <span>{club}</span> : null}
        </p>
      </div>
      <div className="sm:shrink-0">{actions}</div>
    </div>
  );
}

function GroupLabel({ label, hint }: { label: string; hint?: string }) {
  return (
    <div className="mb-2 flex min-h-5 items-baseline justify-between gap-2 px-0.5">
      <h2 className="font-semibold text-[13px] text-muted-foreground leading-[18px]">{label}</h2>
      {hint ? <span className="text-muted-foreground text-xs">{hint}</span> : null}
    </div>
  );
}

function DocCard({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col">
      <GroupLabel label={label} hint={hint} />
      <div className="flex-1 overflow-hidden rounded-xl bg-card shadow-card">{children}</div>
    </section>
  );
}

function ValueRows({ rows }: { rows: { label: string; value: ReactNode; strong?: boolean }[] }) {
  return (
    <dl className="divide-y">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex min-h-10 items-center justify-between gap-4 px-3.5 py-2.5 text-sm"
        >
          <dt className={row.strong ? "font-medium" : "text-muted-foreground"}>{row.label}</dt>
          <dd className={cn("min-w-0 text-right tabular-nums", row.strong ? "font-semibold" : "font-medium")}>
            {row.value ?? "—"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const MONTH_STYLE: Record<PeriodMonth["state"], { icon: typeof Check | null; tone: string; box: string }> = {
  sent: { icon: Check, tone: "text-success", box: "bg-muted/60" },
  missing: { icon: AlertCircle, tone: "text-warning", box: "bg-warning/10" },
  running: { icon: Clock, tone: "text-info", box: "bg-muted/60" },
  future: { icon: null, tone: "text-muted-foreground", box: "ring-1 ring-inset ring-border" },
  notApplicable: { icon: Minus, tone: "text-muted-foreground", box: "bg-muted/30 text-muted-foreground" },
};

function MonthStrip({ months }: { months: PeriodMonth[] }) {
  const t = useTranslations("periodicReports.document.month");
  const locale = useLocale();
  const year = months.length > 6;
  const format = new Intl.DateTimeFormat(localeToBcp47(locale), {
    month: year ? "short" : "long",
    timeZone: "UTC",
  });
  return (
    <ol
      aria-label={t("label")}
      className={cn("mt-3.5 grid gap-2", year ? "grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-12" : "grid-cols-3")}
    >
      {months.map((item) => {
        const name = capitalize(
          format.format(new Date(Date.UTC(item.year, item.month - 1, 1))).replace(".", ""),
          locale,
        );
        const style = MONTH_STYLE[item.state];
        const Icon = style.icon;
        return (
          <li
            key={`${item.year}-${item.month}`}
            title={`${name}: ${t(item.state)}`}
            className={cn(
              "flex flex-col gap-1 rounded-lg text-sm",
              style.box,
              year ? "items-center px-1 py-2 text-center" : "px-3 py-2.5",
            )}
          >
            <b className="font-semibold">{name}</b>
            <span className={cn("inline-flex items-center gap-1 text-xs", style.tone)}>
              {Icon ? (
                <Icon className="size-3.5" aria-hidden="true" />
              ) : (
                <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
              )}
              <span className={year ? "sr-only" : undefined}>{t(item.state)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export interface ReportDocumentProps {
  kind: "quarterly" | "annual";
  status: string;
  closedAt: string | null | undefined;
  calculatedAt: string | null | undefined;
  /** Every month of the period, in order. */
  months: ReportYearMonth[];
  /** Months with a submitted monthly report. */
  covered: ReportYearMonth[] | null | undefined;
  computed: PeriodicComputedBase | null;
  baptized: number | null | undefined;
  baptizedTarget?: number | null;
  meetings: { label: string; value: string | null }[];
  /** Annual only: members with the most honors completed. */
  topAchievers?: { user_id?: string | null; name?: string | null; honors_count?: number | null }[] | null;
  narrative: { label: string; items: ReportMonthlyText | null | undefined }[];
  /** Override for tests; defaults to today in the display zone. */
  today?: string;
}

/**
 * A periodic report read as a document: what state it is in and which monthly
 * reports it rests on, the headline figures, then finances, meetings and the
 * board side by side, and last what the club wrote each month.
 */
export function PeriodicReportDocument({
  kind,
  status,
  closedAt,
  calculatedAt,
  months,
  covered,
  computed,
  baptized,
  baptizedTarget = null,
  meetings,
  topAchievers,
  narrative,
  today = todayInDisplayZone(),
}: ReportDocumentProps) {
  const t = useTranslations("periodicReports.document");
  const tCommon = useTranslations("periodicReports.common");
  const tAnnual = useTranslations("periodicReports.annual.computed");
  const locale = useLocale();
  const roleLabel = useRoleLabel();
  const formatNumber = useFormatNumber();
  const formatCurrency = useFormatCurrency();
  const formatDate = useFormatDate();
  const formatDateTime = useFormatDateTime();

  const isClosed = status === "finalized";
  const states = periodMonthStates(months, covered, today, computed?.months_applicable);
  // Months the section did not exist in are neither owed nor counted.
  const counted = states.filter((item) => item.state !== "notApplicable");
  const sent = states.filter((item) => item.state === "sent").length;
  const missing = states.filter((item) => item.state === "missing");
  const due = states.filter((item) => item.state === "sent" || item.state === "missing").length;
  const monthName = new Intl.DateTimeFormat(localeToBcp47(locale), { month: "long", timeZone: "UTC" });
  const list = new Intl.ListFormat(localeToBcp47(locale), { style: "long", type: "conjunction" });

  const finding = isClosed
    ? {
        icon: Lock,
        tile: "bg-muted text-muted-foreground",
        title: closedAt
          ? t("finding.closedTitle", {
              date: formatDate(closedAt, { day: "numeric", month: "short", year: "numeric" }),
            })
          : tCommon("status.finalized"),
        text: t("finding.closedText", { sent, total: counted.length }),
      }
    : missing.length > 0
      ? {
          icon: AlertCircle,
          tile: "bg-warning/10 text-warning",
          // Up to two months are named; more are counted and the strip shows which.
          title:
            missing.length > 2
              ? t("finding.missingManyTitle", { count: missing.length })
              : t("finding.missingTitle", {
                  count: missing.length,
                  months: list.format(
                    missing.map((item) => monthName.format(new Date(Date.UTC(item.year, item.month - 1, 1)))),
                  ),
                }),
          text: t("finding.missingText", { sent, due }),
        }
      : {
          icon: RefreshCw,
          tile: "bg-info/10 text-info",
          title: t("finding.openTitle", { sent, total: counted.length }),
          text: t("finding.openText"),
        };
  const FindingIcon = finding.icon;

  const count = (value: number | null | undefined) => (value == null ? null : formatNumber(value));
  const money = (value: number | null | undefined) => (value == null ? null : formatCurrency(value));
  const signed = (value: number) => `${value >= 0 ? "+" : "−"}${formatCurrency(Math.abs(value))}`;

  const finances = computed?.finances ?? null;
  const result = finances?.balance ?? null;
  const resultClass = result == null ? undefined : result >= 0 ? "text-success" : "text-destructive";
  const directiva: ReportDirectivaMember[] = computed?.directiva ?? [];
  const filledNarrative = narrative
    .map((entry) => ({ ...entry, items: (entry.items ?? []).filter((item) => item.text?.trim()) }))
    .filter((entry) => entry.items.length > 0);
  const monthLabel = new Intl.DateTimeFormat(localeToBcp47(locale), { month: "long", timeZone: "UTC" });

  const narrativeCard = (hint: string) => (
    <DocCard label={t("narrative.title")} hint={hint}>
      {filledNarrative.length === 0 ? (
        <p className="px-3.5 py-3 text-muted-foreground text-sm">{t("narrative.empty")}</p>
      ) : (
        <div
          className={cn(
            "grid divide-y",
            kind === "quarterly" &&
              filledNarrative.length > 1 &&
              "md:grid-cols-2 md:divide-x md:divide-y-0",
          )}
        >
          {filledNarrative.map((entry) => (
            <div key={entry.label} className="p-3.5">
              <h3 className="mb-2.5 font-semibold text-[13px] leading-[18px]">{entry.label}</h3>
              <dl className="flex flex-col gap-2.5 text-sm">
                {entry.items.map((item) => (
                  <div key={`${item.year}-${item.month}`}>
                    <dt className="font-semibold text-muted-foreground text-xs leading-4">
                      {capitalize(monthLabel.format(new Date(Date.UTC(item.year, item.month - 1, 1))), locale)}
                    </dt>
                    <dd className="mt-0.5 max-w-[70ch] whitespace-pre-wrap leading-5">{item.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      )}
    </DocCard>
  );

  return (
    <div className="space-y-5">
      <section aria-label={t("finding.label")} className="rounded-xl bg-card p-3.5 shadow-card">
        <div className="flex flex-wrap items-start gap-3">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", finding.tile)}>
            <FindingIcon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[15px] leading-5">{finding.title}</p>
            <p className="mt-0.5 max-w-[70ch] text-muted-foreground text-sm">{finding.text}</p>
          </div>
          <span className="w-full pl-11 text-muted-foreground text-xs sm:w-auto sm:whitespace-nowrap sm:pt-0.5 sm:pl-0">
            {calculatedAt
              ? t("finding.calculatedAt", {
                  date: formatDateTime(calculatedAt, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                })
              : tCommon("notCalculated")}
          </span>
        </div>
        {states.length > 0 ? <MonthStrip months={states} /> : null}
      </section>

      {computed ? (
        <>
          <KpiStrip rowFrom="xl" aria-label={t("kpi.label")}>
            <KpiStripItem label={t("kpi.members")} value={count(computed.member_count) ?? "—"} />
            <KpiStripItem label={t("kpi.activities")} value={count(computed.activities?.total) ?? "—"} />
            <KpiStripItem
              label={kind === "annual" ? t("kpi.baptizedYear") : t("kpi.baptized")}
              value={count(baptized) ?? "—"}
              unit={baptizedTarget != null ? t("kpi.ofTarget", { target: formatNumber(baptizedTarget) }) : undefined}
            />
            <KpiStripItem
              label={t("kpi.honors")}
              value={count(computed.honors?.completed) ?? "—"}
              unit={
                computed.honors?.started != null
                  ? t("kpi.ofStarted", { count: formatNumber(computed.honors.started) })
                  : undefined
              }
            />
            <KpiStripItem
              label={t("kpi.result")}
              value={result == null ? "—" : signed(result)}
              valueClassName={resultClass}
            />
          </KpiStrip>

          <div className="grid gap-4 lg:grid-cols-3">
            <DocCard
              label={t("finances.title")}
              // Movements without a section count for no report, so say whose these are.
              hint={computed?.section?.name ? t("finances.sectionOnly", { name: computed.section.name }) : undefined}
            >
              <ValueRows
                rows={[
                  // Reports computed before per-section reports have no opening balance.
                  ...(finances?.opening_balance == null
                    ? []
                    : [{ label: t("finances.openingBalance"), value: money(finances.opening_balance) }]),
                  { label: t("finances.income"), value: money(finances?.income) },
                  {
                    label: t("finances.expenses"),
                    value: finances?.expenses == null ? null : `−${formatCurrency(Math.abs(finances.expenses))}`,
                  },
                  {
                    label: t("finances.result"),
                    value: result == null ? null : <span className={resultClass}>{signed(result)}</span>,
                    strong: true,
                  },
                  { label: t("finances.totalBalance"), value: money(finances?.total_balance) },
                  { label: t("finances.transactions"), value: count(finances?.transactions) },
                ]}
              />
            </DocCard>
            <DocCard label={t("meetings.title")}>
              <ValueRows rows={meetings} />
            </DocCard>
            <DocCard label={t("directiva.title")} hint={t("directiva.hint")}>
              {directiva.length === 0 ? (
                <p className="px-3.5 py-3 text-muted-foreground text-sm">{tCommon("computed.directivaEmpty")}</p>
              ) : (
                <ul className="divide-y">
                  {directiva.map((member, index) => (
                    <li
                      key={`${member.user_id ?? "member"}-${index}`}
                      className="grid min-h-10 grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2.5 px-3.5 py-2 text-sm"
                    >
                      <UserAvatar name={member.name ?? "?"} size={24} />
                      <span className="truncate font-medium">{member.name ?? "—"}</span>
                      <span className="text-right text-muted-foreground">
                        {member.role ? roleLabel(member.role) : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </DocCard>
          </div>

          {topAchievers !== undefined ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <DocCard label={t("top.title")} hint={t("top.hint")}>
                {(topAchievers ?? []).length === 0 ? (
                  <p className="px-3.5 py-3 text-muted-foreground text-sm">{tAnnual("topAchieversEmpty")}</p>
                ) : (
                  <ol className="py-1.5">
                    {(topAchievers ?? []).map((person, index) => (
                      <li
                        key={`${person.user_id ?? "achiever"}-${index}`}
                        className="grid min-h-8 grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-2 px-3.5 py-1 text-sm"
                      >
                        <span className="text-muted-foreground tabular-nums">{index + 1}</span>
                        <span className="truncate font-medium">{person.name ?? "—"}</span>
                        <span className="text-muted-foreground tabular-nums">
                          {person.honors_count == null
                            ? ""
                            : tAnnual("honorsCount", { count: person.honors_count })}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </DocCard>
              {narrativeCard(t("narrative.hintShort"))}
            </div>
          ) : (
            narrativeCard(t("narrative.hint"))
          )}
        </>
      ) : (
        <EmptyState icon={Inbox} title={tCommon("computed.empty")} />
      )}
    </div>
  );
}
