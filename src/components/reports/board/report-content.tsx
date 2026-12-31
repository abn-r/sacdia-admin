"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  FilePen,
  FileX,
  Info,
  Lock,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";

import { StateChip } from "@/components/reports/board/chips";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type {
  MonthlyClubData,
  MonthlyDeliveryRow,
  MonthlySectionReport,
  PeriodicDeliveryRow,
  PeriodicMonthState,
  PeriodicSectionReport,
} from "@/lib/api/reports-delivery";
import type { AnnualComputedData, QuarterlyComputedData } from "@/lib/api/reports";
import { formatCalendarDate, useFormatCurrency } from "@/lib/format-locale";
import { formatInstantDay, joinWords } from "@/lib/reports/format";
import { monthInSentence, monthTitle } from "@/lib/reports/period";
import type { ChipModel } from "@/lib/reports/delivery-model";
import { cn } from "@/lib/utils";

// ─── Building blocks ──────────────────────────────────────────────────────────

export type StatusTone = "success" | "info" | "warning" | "destructive" | "muted";

const TONE_BOX: Record<StatusTone, string> = {
  success: "bg-success/8 [&_[data-slot=status-icon]]:text-success",
  info: "bg-info/8 [&_[data-slot=status-icon]]:text-info",
  warning: "bg-warning/12 [&_[data-slot=status-icon]]:text-warning-foreground dark:[&_[data-slot=status-icon]]:text-warning",
  destructive: "bg-destructive/8 [&_[data-slot=status-icon]]:text-destructive",
  muted: "bg-muted [&_[data-slot=status-icon]]:text-muted-foreground",
};

/** The report's state in one sentence, with the action that changes it. */
export function StatusBox({
  tone,
  icon: Icon,
  title,
  text,
  actions,
}: {
  tone: StatusTone;
  icon: LucideIcon;
  title: string;
  text?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div role="status" className={cn("flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-start", TONE_BOX[tone])}>
      <Icon data-slot="status-icon" className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-semibold text-foreground text-sm">{title}</p>
        {text ? <p className="text-muted-foreground text-sm">{text}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2 sm:shrink-0">{actions}</div> : null}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-muted-foreground text-sm">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function Group({ title, meta, children }: { title: string; meta?: string; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-xl bg-card p-4 shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold text-foreground text-sm tracking-tight">{title}</h3>
        {meta ? <span className="text-muted-foreground text-xs">{meta}</span> : null}
      </div>
      {children}
    </section>
  );
}

export function ValueRows({ rows }: { rows: readonly [string, ReactNode][] }) {
  return (
    <dl className="divide-y text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-1.5">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-right font-medium text-foreground tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PlainList({ items, empty }: { items: { key: string; title: ReactNode; sub?: ReactNode; side?: ReactNode }[]; empty?: string }) {
  if (items.length === 0) return empty ? <p className="text-muted-foreground text-sm">{empty}</p> : null;
  return (
    <ul className="divide-y text-sm">
      {items.map((item) => (
        <li key={item.key} className="flex items-center justify-between gap-3 py-1.5">
          <span className="min-w-0">
            <span className="block truncate text-foreground">{item.title}</span>
            {item.sub ? <span className="block truncate text-muted-foreground text-xs">{item.sub}</span> : null}
          </span>
          {item.side ? <span className="shrink-0 text-muted-foreground text-xs">{item.side}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Four figures in a row at the top of the sheet. */
export function Facts({ items }: { items: readonly [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-lg bg-muted px-3 py-2">
          <dt className="text-muted-foreground text-xs">{label}</dt>
          <dd className="font-semibold text-foreground tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function useMoney() {
  const formatCurrency = useFormatCurrency();
  return (value: number | null | undefined) => (value == null ? "—" : formatCurrency(value));
}

function signed(value: number, money: (value: number) => string): string {
  return value > 0 ? `+${money(value)}` : money(value);
}

// ─── Monthly ──────────────────────────────────────────────────────────────────

/** State of a monthly report in words; `actions` holds «Generar y entregar ahora» when it applies. */
export function MonthlyStatus({
  row,
  yearEnd,
  actions,
}: {
  row: MonthlyDeliveryRow;
  /** End date of the ecclesiastical year, for the closing month. */
  yearEnd: string | null;
  actions?: ReactNode;
}) {
  const t = useTranslations("reportsBoard.status");
  const locale = useLocale();
  const day = (iso: string | null) => formatInstantDay(iso, locale);
  const how = row.delivered_via ? t(`how.${row.delivered_via}`) : t("how.cut");

  if (row.state === "delivered") {
    return (
      <StatusBox
        tone="success"
        icon={CheckCircle2}
        title={t("delivered.title", { date: day(row.delivered_at) })}
        text={t("delivered.text", { how })}
      />
    );
  }
  if (row.state === "empty") {
    return (
      <StatusBox
        tone="warning"
        icon={FileX}
        title={t("empty.title", { date: day(row.delivered_at) })}
        text={t("empty.text", { how })}
      />
    );
  }
  if (row.state === "late") {
    if (row.late_reason === "year_closed") {
      return <StatusBox tone="destructive" icon={FileX} title={t("lateYearClosed.title")} text={t("lateYearClosed.text")} />;
    }
    return (
      <StatusBox
        tone="destructive"
        icon={Clock}
        title={t("late.title", { count: row.days_late ?? 0, date: day(row.cut_at) })}
        text={row.late_reason === "enrollment_pending" ? t("late.enrollmentPending") : t("late.default")}
        actions={actions}
      />
    );
  }
  const kind = row.capture_kind ?? "not_opened";
  return (
    <StatusBox
      tone="info"
      icon={FilePen}
      title={
        row.at_year_close && yearEnd
          ? t("capture.titleYearEnd", { date: formatCalendarDate(yearEnd, locale, "short") })
          : t("capture.title", { date: day(row.cut_at) })
      }
      text={t(`capture.${kind}`)}
    />
  );
}

export type FactKey =
  | "members"
  | "activities"
  | "honorsCompleted"
  | "monthResult"
  | "monthsDelivered"
  | "ofTotal"
  | "closingBalance";

export function monthlyFacts(
  detail: MonthlySectionReport,
  t: (key: FactKey) => string,
  money: (value: number) => string,
): [string, ReactNode][] {
  const system = detail.system;
  const result = system?.finances ? system.finances.income - system.finances.expenses : null;
  return [
    [t("members"), system?.member_count ?? detail.row.member_count ?? "—"],
    [t("activities"), system?.activities.length ?? detail.row.activities_count ?? "—"],
    [t("honorsCompleted"), system?.honors.completed ?? "—"],
    [t("monthResult"), result === null ? "—" : signed(result, money)],
  ];
}

function ClubDataGroup({ data, state }: { data: MonthlyClubData | null; state: MonthlyDeliveryRow["state"] }) {
  const t = useTranslations("reportsBoard.groups");
  if (!data) {
    const empty =
      state === "capture" ? t("noClubDataCapture") : state === "late" ? t("noClubDataLate") : t("noClubData");
    return (
      <Group title={t("clubData")}>
        <p className="text-muted-foreground text-sm">{empty}</p>
      </Group>
    );
  }
  const yesNo = (value: boolean) => (value ? t("yes") : t("no"));
  return (
    <Group title={t("clubData")} meta={t("clubDataMeta")}>
      <ValueRows
        rows={[
          [t("fields.planningMeetings"), data.planning_meetings],
          [t("fields.parentMeetings"), data.parent_meetings],
          [t("fields.youthCouncil"), data.youth_council_attendance],
          [t("fields.churchBoard"), data.church_board_attendance],
          [t("fields.soulTarget"), data.soul_target],
          [t("fields.unbaptized"), data.unbaptized_members],
          [t("fields.bibleStudiesReceiving"), data.bible_studies_receiving],
          [t("fields.weeklyBible"), yesNo(data.has_weekly_bible_instruction)],
          [t("fields.bibleStudiesGiven"), yesNo(data.bible_studies_given)],
          [t("fields.literature"), yesNo(data.literature_distributed)],
          [t("fields.baptizedMonth"), data.baptized_this_month],
          [t("fields.baptizedTotal"), data.total_baptized],
          [t("fields.certificates"), yesNo(data.certificates_delivered)],
          [t("fields.booklet"), yesNo(data.members_have_booklet)],
          [t("fields.bookletSigned"), yesNo(data.booklet_requirements_signed)],
        ]}
      />
      {data.club_participation_description ? (
        <TextBlock label={t("fields.participation")} text={data.club_participation_description} />
      ) : null}
      {data.community_service_description ? (
        <TextBlock label={t("fields.service")} text={data.community_service_description} />
      ) : null}
    </Group>
  );
}

function TextBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="space-y-0.5 pt-2 text-sm">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="whitespace-pre-line text-foreground">{text}</p>
    </div>
  );
}

/** What the monthly report carries. `essential` (the sheet) keeps club data, money, activities and honors. */
export function MonthlyGroups({
  detail,
  essential = false,
}: {
  detail: MonthlySectionReport;
  essential?: boolean;
}) {
  const t = useTranslations("reportsBoard.groups");
  const locale = useLocale();
  const money = useMoney();
  const system = detail.system;
  const finances = system?.finances ?? null;
  const result = finances ? finances.income - finances.expenses : null;

  const clubData = <ClubDataGroup data={detail.club_data} state={detail.row.state} />;
  const financesGroup = (
    <Group title={t("finances")}>
      {finances ? (
        <ValueRows
          rows={[
            [t("income"), money(finances.income)],
            [t("expenses"), money(finances.expenses)],
            [t("monthResult"), result === null ? "—" : signed(result, (v) => money(v))],
            [t("transactions"), finances.transactions],
          ]}
        />
      ) : (
        <p className="text-muted-foreground text-sm">{t("noFinances")}</p>
      )}
    </Group>
  );
  const activities = system?.activities ?? [];
  const activitiesGroup = (
    <Group title={t("activities")} meta={t("activitiesCount", { count: activities.length })}>
      <PlainList
        empty={t("noActivities")}
        items={activities.map((activity, index) => ({
          key: `${activity.name}-${index}`,
          title: activity.name,
          sub: activity.type ?? undefined,
          side: activity.date ? formatCalendarDate(activity.date, locale, "short") : undefined,
        }))}
      />
    </Group>
  );
  const honors = system?.honors;
  const honorsGroup = (
    <Group title={t("honors")}>
      <ValueRows
        rows={[
          [t("started"), honors?.started ?? 0],
          [t("completed"), honors?.completed ?? 0],
        ]}
      />
      <PlainList
        items={(honors?.items ?? []).map((honor, index) => ({
          key: `${honor.honor_name}-${index}`,
          title: honor.honor_name,
          sub: honor.user_name,
          side: honor.validated ? t("validated") : t("inReview"),
        }))}
      />
    </Group>
  );

  if (essential) {
    return (
      <div className="space-y-3">
        {clubData}
        {financesGroup}
        {activitiesGroup}
        {honorsGroup}
      </div>
    );
  }

  const section = detail.section;
  const directiva = system?.directiva ?? [];
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="space-y-3">
        {clubData}
        {financesGroup}
        {activitiesGroup}
      </div>
      <div className="space-y-3">
        <Group title={t("club")}>
          <ValueRows
            rows={[
              [t("clubName"), section.club?.name ?? "—"],
              [t("section"), section.club_type?.name ?? "—"],
              [t("field"), section.local_field?.name ?? "—"],
              [t("members"), system?.member_count ?? "—"],
              [t("meetingDays"), system?.meeting_days ?? "—"],
            ]}
          />
        </Group>
        {honorsGroup}
        <Group title={t("directiva")} meta={t("people", { count: directiva.length })}>
          <PlainList
            empty={t("noDirectiva")}
            items={directiva.map((member, index) => ({ key: `${member.name}-${index}`, title: member.name, side: member.role }))}
          />
        </Group>
      </div>
    </div>
  );
}

// ─── Quarterly and annual ─────────────────────────────────────────────────────

const MONTH_CHIP: Record<PeriodicMonthState, ChipModel | null> = {
  delivered: { key: "delivered", tone: "outline" },
  empty: { key: "empty", tone: "warning" },
  late: { key: "late", tone: "destructive" },
  capture: { key: "capture", tone: "info" },
  not_started: null,
};

/**
 * The months of a quarter or a year: one sentence with what is missing; the
 * month by month opens on demand.
 */
export function MonthsLine({
  months,
  status,
  monthHref,
}: {
  months: PeriodicSectionReport["months"];
  status: "running" | "closed" | null;
  monthHref?: (year: number, month: number) => string;
}) {
  const t = useTranslations("reportsBoard.monthsLine");
  const tChips = useTranslations("reportsBoard.chips");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const delivered = months.filter((m) => m.state === "delivered" || m.state === "empty").length;
  const empty = months.filter((m) => m.state === "empty").length;
  const late = months.filter((m) => m.state === "late");
  const capture = months.filter((m) => m.state === "capture");
  const names = (list: typeof months) => joinWords(list.map((m) => monthInSentence(m.month, locale)), locale);

  const parts = [t(status === "closed" ? "closed" : "running", { done: delivered, total: months.length })];
  if (empty) parts.push(t("empty", { count: empty }));
  if (late.length) parts.push(t("late", { count: late.length, months: names(late) }));
  if (capture.length) {
    parts.push(t("capture", { months: names(capture), date: formatInstantDay(capture.at(-1)?.cut_at, locale) }));
  }
  if (!empty && !late.length && !capture.length) parts.push(t("nothing"));

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-xl bg-muted/60">
      <CollapsibleTrigger className="flex w-full items-start justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <span className="flex items-start gap-2">
          <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="text-foreground">{`${parts.join("; ")}.`}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
          {t("more")}
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="divide-y border-t px-4 text-sm">
          {months.map((m) => {
            const chip = MONTH_CHIP[m.state];
            const label = monthTitle(m.year, m.month, locale);
            const sub =
              m.state === "delivered" || m.state === "empty"
                ? t("deliveredOn", { date: formatInstantDay(m.delivered_at, locale) })
                : m.state === "late"
                  ? m.days_late
                    ? t("lateDays", { count: m.days_late })
                    : t("notDelivered")
                  : m.state === "capture"
                    ? t("cut", { date: formatInstantDay(m.cut_at, locale) })
                    : t("notStarted");
            return (
              <li key={`${m.year}-${m.month}`} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  {monthHref ? (
                    <a href={monthHref(m.year, m.month)} className="font-medium text-foreground hover:underline">
                      {label}
                    </a>
                  ) : (
                    <span className="font-medium text-foreground">{label}</span>
                  )}
                  <span className="block text-muted-foreground text-xs">{sub}</span>
                </span>
                {chip ? <StateChip chip={chip} /> : <span className="text-muted-foreground text-xs">{tChips("notStarted")}</span>}
              </li>
            );
          })}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** State of a quarterly or annual report in words, with «Generar ahora» or «Recalcular…» when they apply. */
export function PeriodicStatus({
  row,
  periodLabel,
  closesAt,
  atYearClose,
  actions,
  note,
}: {
  row: PeriodicDeliveryRow;
  periodLabel: string;
  /** When the period closes (or the year freezes). */
  closesAt: string | null;
  atYearClose: boolean;
  actions?: ReactNode;
  note?: string;
}) {
  const t = useTranslations("reportsBoard.status");
  const locale = useLocale();
  const day = (iso: string | null) => formatInstantDay(iso, locale);
  if (!row.report_id || !row.status) {
    return (
      <StatusBox
        tone="muted"
        icon={FileX}
        title={t("notGenerated.title")}
        text={t("notGenerated.text", { period: periodLabel, date: day(closesAt) })}
        actions={actions}
      />
    );
  }
  if (row.status === "running") {
    return (
      <StatusBox
        tone="info"
        icon={RefreshCw}
        title={t("running.title", { done: row.months_submitted, total: row.months_total })}
        text={t(atYearClose ? "running.textYearEnd" : "running.text", { date: day(closesAt) })}
      />
    );
  }
  const text = [
    t(atYearClose ? "closed.textYearEnd" : "closed.text"),
    row.recalculated_at ? t("closed.recalculated", { date: day(row.recalculated_at) }) : null,
    note ?? null,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <StatusBox
      tone="success"
      icon={Lock}
      title={t(atYearClose ? "closed.titleYearEnd" : "closed.title", { date: day(row.finalized_at) })}
      text={text}
      actions={actions}
    />
  );
}

type PeriodicData = QuarterlyComputedData & AnnualComputedData;

export function periodicFacts(
  row: PeriodicDeliveryRow,
  data: QuarterlyComputedData | AnnualComputedData | null,
  t: (key: FactKey, values?: Record<string, number>) => string,
  money: (value: number) => string,
): [string, ReactNode][] {
  return [
    [t("members"), data?.member_count ?? "—"],
    [t("activities"), data?.activities?.total ?? "—"],
    [t("monthsDelivered"), t("ofTotal", { good: row.months_submitted, total: row.months_total })],
    [t("closingBalance"), data?.finances?.total_balance == null ? "—" : money(data.finances.total_balance)],
  ];
}

/** What the quarterly or annual report carries; `essential` is the sheet's single column. */
export function PeriodicGroups({
  data,
  essential = false,
}: {
  data: QuarterlyComputedData | AnnualComputedData;
  essential?: boolean;
}) {
  const t = useTranslations("reportsBoard.groups");
  const locale = useLocale();
  const money = useMoney();
  const d = data as PeriodicData;
  const fin = d.finances ?? {};
  const md = d.monthly_data ?? {};
  const balance = fin.balance ?? null;
  const baptized = md.baptized_this_quarter ?? md.baptized_this_year ?? null;
  const texts = [...(md.club_participation_description ?? []), ...(md.community_service_description ?? [])].sort(
    (a, b) => a.year * 12 + a.month - (b.year * 12 + b.month),
  );

  const section = (
    <Group title={t("sectionGroup")}>
      <ValueRows
        rows={[
          [t("members"), d.member_count ?? "—"],
          [t("activities"), d.activities?.total ?? "—"],
        ]}
      />
    </Group>
  );
  const finances = (
    <Group title={t("finances")}>
      <ValueRows
        rows={[
          [t("openingBalance"), money(fin.opening_balance)],
          [t("income"), money(fin.income)],
          [t("expenses"), money(fin.expenses)],
          [t("periodResult"), balance === null ? "—" : signed(balance, (v) => money(v))],
          [t("closingBalance"), money(fin.total_balance)],
        ]}
      />
    </Group>
  );
  const meetings = (
    <Group title={t("meetings")} meta={t("meetingsMeta", { count: md.months_submitted ?? 0 })}>
      <ValueRows
        rows={[
          [t("fields.planningMeetings"), md.planning_meetings ?? "—"],
          [t("fields.parentMeetings"), md.parent_meetings ?? "—"],
          ...(md.youth_council_attendance != null
            ? ([[t("fields.youthCouncil"), md.youth_council_attendance]] as [string, ReactNode][])
            : []),
          ...(md.church_board_attendance != null
            ? ([[t("fields.churchBoard"), md.church_board_attendance]] as [string, ReactNode][])
            : []),
          [t("baptized"), baptized ?? "—"],
          ...(md.soul_target != null ? ([[t("fields.soulTarget"), md.soul_target]] as [string, ReactNode][]) : []),
          ...(md.total_baptized != null ? ([[t("fields.baptizedTotal"), md.total_baptized]] as [string, ReactNode][]) : []),
          ...(md.certificates_delivered != null
            ? ([[t("fields.certificates"), md.certificates_delivered ? t("yes") : t("no")]] as [string, ReactNode][])
            : []),
          [t("camporees"), md.camporees_attended ?? "—"],
        ]}
      />
    </Group>
  );
  const honors = (
    <Group title={t("honors")}>
      <ValueRows
        rows={[
          [t("started"), d.honors?.started ?? 0],
          [t("completed"), d.honors?.completed ?? 0],
        ]}
      />
    </Group>
  );
  // «Más especialidades completadas»: the people, without counts or order words.
  const achievers = d.top_achievers ? (
    <Group title={t("topAchievers")} meta={t("topAchieversMeta")}>
      <PlainList
        empty={t("noAchievers")}
        items={d.top_achievers.map((person, index) => ({
          key: person.user_id ?? String(index),
          title: person.name ?? "—",
        }))}
      />
    </Group>
  ) : null;
  const told = (
    <Group title={t("told")}>
      {texts.length ? (
        texts.map((entry, index) => (
          <TextBlock key={`${entry.year}-${entry.month}-${index}`} label={monthTitle(entry.year, entry.month, locale)} text={entry.text} />
        ))
      ) : (
        <p className="text-muted-foreground text-sm">{t("noTold")}</p>
      )}
    </Group>
  );

  if (essential) {
    return (
      <div className="space-y-3">
        {section}
        {finances}
        {meetings}
        {honors}
        {achievers}
      </div>
    );
  }
  const directiva = d.directiva ?? [];
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="space-y-3">
        {section}
        {finances}
        {honors}
        {achievers}
      </div>
      <div className="space-y-3">
        {meetings}
        {told}
        <Group title={t("directiva")} meta={t("people", { count: directiva.length })}>
          <PlainList
            empty={t("noDirectiva")}
            items={directiva.map((member, index) => ({
              key: `${member.name}-${index}`,
              title: member.name ?? "—",
              side: member.role ?? undefined,
            }))}
          />
        </Group>
      </div>
    </div>
  );
}
