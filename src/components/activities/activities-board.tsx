"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileSearch,
  LayoutGrid,
  Plus,
  Search,
  X,
} from "lucide-react";
import { useLocale } from "next-intl";
import { ActivitiesCalendar, ActivitiesCalendarSkeleton, PRESSED_GROUP, PRESSED_ITEM } from "@/components/activities/activities-calendar";
import { ActivitiesSectionBlocks } from "@/components/activities/activities-section-blocks";
import { ActivitiesSummary } from "@/components/activities/activities-summary";
import { ListTable } from "@/components/activities/activities-table";
import { useBoardState } from "@/components/activities/activities-board-context";
import {
  BoardEnvProvider,
  SectionLogo,
  useBoardEnv,
  useScreenT,
  type BoardCapabilities,
  type BoardEnv,
  type BoardSection,
} from "@/components/activities/activity-row-parts";
import { ActivityReportSheet } from "@/components/activities/activity-report-sheet";
import { RollSheet } from "@/components/activities/activity-roll";
import { ActivitySeriesSheet } from "@/components/activities/activity-series-sheet";
import { DeleteActivityDialog } from "@/components/activities/delete-activity-dialog";
import { NextMissingBar } from "@/components/activities/next-missing-bar";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState, type ErrorStateDetail, type ErrorStateKind } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  boardStats,
  filterRows,
  hasFilters,
  isJoint,
  nextSort,
  rowsOfSection,
  sectionsOf,
  sortRows,
} from "@/lib/activities/board";
import { periodLabel, periodRangeLabel } from "@/lib/activities/format";
import { ACTIVITIES_BASE_PATH } from "@/lib/activities/helpers";
import {
  CALENDAR_MONTH_PARAM,
  calendarMonth,
  changePeriodKind,
  DATE_PARAM,
  PERIOD_KINDS,
  PERIOD_PARAM,
  periodContains,
  readBoardView,
  shiftPeriod,
  VIEW_COOKIE,
  VIEW_PARAM,
  type BoardView,
  type Period,
  type PeriodKind,
} from "@/lib/activities/period";
import type { Activity, ActivitySectionMembers } from "@/lib/api/activities";
import { useClubContext } from "@/lib/club-context/use-club-context";
import { cn } from "@/lib/utils";

export type { BoardCapabilities, BoardSection };

export type ActivitiesBoardProps = {
  state: "data" | "loading" | "error" | "empty";
  clubId: number;
  clubName: string;
  /** Sections the reader sees (a coordinator: only the ones they cover). */
  sections: BoardSection[];
  /** Section tab, or null for the whole club. */
  sectionId: number | null;
  /** View when the URL names none: the remembered one, else «Por sección». */
  defaultView: BoardView;
  period: Period;
  today: string;
  /** Rows of the period (every visible section; the board narrows to the tab). */
  rows?: Activity[];
  /** From today on, for «Próximas». */
  upcoming?: Activity[];
  /** Current members per visible section (top-level `section_members`); absent while the API does not send it. */
  sectionMembers?: ActivitySectionMembers[];
  capabilities: BoardCapabilities;
  error?: { kind: ErrorStateKind; detail?: ErrorStateDetail };
  /** The club pill (`ClubContextBar`), rendered by the page. */
  contextBar?: ReactNode;
};

const VIEWS: Array<{ id: BoardView; icon: typeof LayoutGrid; key: "viewSection" | "viewCalendar" | "viewList" }> = [
  { id: "seccion", icon: LayoutGrid, key: "viewSection" },
  { id: "calendario", icon: CalendarDays, key: "viewCalendar" },
  { id: "lista", icon: ClipboardList, key: "viewList" },
];

const KIND_KEYS: Record<PeriodKind, "kindQuarter" | "kindMonth" | "kindYear"> = {
  trimestre: "kindQuarter",
  mes: "kindMonth",
  anio: "kindYear",
};

type Patch = Record<string, string | null>;

function applyPatch(params: URLSearchParams, patch: Patch): URLSearchParams {
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
  }
  return params;
}

/**
 * URL of the list. The period goes through the router (the rows reload); the
 * view and the calendar month are client-only and change the URL in place.
 */
function useBoardUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const navigate = useCallback(
    (patch: Patch) => {
      const next = applyPatch(new URLSearchParams(searchParams?.toString() ?? ""), patch);
      router.push(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams],
  );
  const setInPlace = useCallback(
    (patch: Patch, mode: "push" | "replace") => {
      const next = applyPatch(new URLSearchParams(window.location.search), patch);
      const url = `${pathname}?${next.toString()}`;
      if (mode === "push") window.history.pushState(null, "", url);
      else window.history.replaceState(null, "", url);
    },
    [pathname],
  );
  return { searchParams, navigate, setInPlace };
}

function rememberView(view: BoardView) {
  document.cookie = `${VIEW_COOKIE}=${view}; path=/; max-age=31536000; samesite=lax`;
}

function SectionTabs({
  clubId,
  sections,
  sectionId,
  counts,
}: {
  clubId: number;
  sections: BoardSection[];
  sectionId: number | null;
  counts: Map<number | "all", number> | null;
}) {
  const t = useScreenT();
  const { select } = useClubContext();
  if (sections.length < 2) return null;
  const tabs: Array<{ id: number | null; label: string; section?: BoardSection }> = [
    { id: null, label: t("allSections") },
    ...sections.map((section) => ({ id: section.id, label: section.name, section })),
  ];
  return (
    <div role="group" aria-label={t("sectionsLabel")} className={PRESSED_GROUP}>
      {tabs.map((tab) => (
        <button
          key={tab.id ?? "all"}
          type="button"
          aria-pressed={tab.id === sectionId}
          onClick={() => select(clubId, tab.id)}
          className={PRESSED_ITEM}
        >
          {tab.section ? <SectionLogo section={tab.section} size={16} /> : null}
          {tab.label}
          {counts ? <span className="tabular-nums text-muted-foreground">{counts.get(tab.id ?? "all") ?? 0}</span> : null}
        </button>
      ))}
    </div>
  );
}

function ViewSwitch({ view, onView }: { view: BoardView; onView: (view: BoardView) => void }) {
  const t = useScreenT();
  return (
    <div role="group" aria-label={t("viewsLabel")} className={cn(PRESSED_GROUP, "sm:ml-auto max-sm:w-full")}>
      {VIEWS.map((item) => (
        <button
          key={item.id}
          type="button"
          title={t(item.key)}
          aria-pressed={item.id === view}
          onClick={() => onView(item.id)}
          className={cn(PRESSED_ITEM, "max-sm:flex-1 max-sm:justify-center sm:max-[1360px]:w-9 sm:max-[1360px]:justify-center sm:max-[1360px]:px-0")}
        >
          <item.icon className="size-4" aria-hidden />
          <span className="sm:max-[1360px]:sr-only">{t(item.key)}</span>
        </button>
      ))}
    </div>
  );
}

function PeriodBar({
  period,
  today,
  types,
  onKind,
  onShift,
  onToday,
}: {
  period: Period;
  today: string;
  types: Array<{ id: number; name: string }>;
  onKind: (kind: PeriodKind) => void;
  onShift: (delta: number) => void;
  onToday: () => void;
}) {
  const t = useScreenT();
  const locale = useLocale();
  const { filters, setFilters } = useBoardState();
  const holdsToday = periodContains(period, today);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div role="group" aria-label={t("periodLabel")} className={cn(PRESSED_GROUP, "max-sm:w-full")}>
        {PERIOD_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={period.kind === kind}
            onClick={() => onKind(kind)}
            className={cn(PRESSED_ITEM, "max-sm:flex-1 max-sm:justify-center")}
          >
            {t(KIND_KEYS[kind])}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1 max-sm:flex-1">
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t("previous", { kind: period.kind })} onClick={() => onShift(-1)}>
          <ChevronLeft aria-hidden />
        </Button>
        <span className="flex min-w-44 flex-col leading-tight max-sm:min-w-0 max-sm:flex-1" aria-live="polite">
          <b className="text-sm font-semibold">{periodLabel(period, locale, t)}</b>
          <small className="text-xs text-muted-foreground tabular-nums">{periodRangeLabel(period, locale, t)}</small>
        </span>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t("next", { kind: period.kind })} onClick={() => onShift(1)}>
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <Button type="button" variant="outline" size="sm" disabled={holdsToday} onClick={onToday}>
        {t("today")}
      </Button>
      <div className="flex flex-wrap items-center gap-2 lg:ml-auto max-lg:w-full">
        {filters.missingOnly ? (
          <Button type="button" variant="soft" size="sm" aria-pressed onClick={() => setFilters({ missingOnly: false })}>
            {t("missingChip")}
            <X aria-hidden />
            <span className="sr-only">{t("removeFilter")}</span>
          </Button>
        ) : null}
        <label className="sr-only" htmlFor="activities-type">
          {t("typeLabel")}
        </label>
        <NativeSelect
          id="activities-type"
          size="sm"
          value={filters.typeId === null ? "" : String(filters.typeId)}
          onChange={(event) => setFilters({ typeId: event.target.value ? Number(event.target.value) : null })}
        >
          <NativeSelectOption value="">{t("allTypes")}</NativeSelectOption>
          {types.map((type) => (
            <NativeSelectOption key={type.id} value={String(type.id)}>
              {type.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <InputGroup className="h-8 w-56 max-lg:flex-1 max-lg:min-w-40">
          <InputGroupAddon>
            <Search className="size-4" aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={t("searchLabel")}
            placeholder={t("searchLabel")}
            autoComplete="off"
            value={filters.query}
            onChange={(event) => setFilters({ query: event.target.value })}
          />
        </InputGroup>
      </div>
    </div>
  );
}

/** «Ver cómo sale en el informe»: the report is per section; over the whole club, pick the section. */
function ReportControl({
  sections,
  focus,
  onShowReport,
}: {
  sections: BoardSection[];
  focus: number | null;
  onShowReport: (sectionId: number) => void;
}) {
  const t = useScreenT();
  if (focus !== null || sections.length === 1) {
    const id = focus ?? sections[0]!.id;
    return (
      <Button type="button" variant="ghost" size="sm" className="text-primary hover:text-primary" onClick={() => onShowReport(id)}>
        <FileSearch aria-hidden />
        {t("report")}
      </Button>
    );
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="text-primary hover:text-primary">
          <FileSearch aria-hidden />
          {t("report")}
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{t("reportPickSection")}</DropdownMenuLabel>
        {sections.map((section) => (
          <DropdownMenuItem key={section.id} onSelect={() => onShowReport(section.id)}>
            <SectionLogo section={section} size={18} />
            {section.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TableSkeleton() {
  const t = useScreenT();
  return (
    <DataTableShell aria-busy="true">
      <div className="divide-y">
        {Array.from({ length: 9 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 px-3 py-3">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-32 max-md:hidden" />
          </div>
        ))}
      </div>
      <p className="sr-only" role="status">
        {t("loading")}
      </p>
    </DataTableShell>
  );
}

export function ActivitiesBoard({
  state,
  clubId,
  clubName,
  sections,
  sectionId,
  defaultView,
  period,
  today,
  rows = [],
  upcoming = [],
  sectionMembers,
  capabilities,
  error,
  contextBar,
}: ActivitiesBoardProps) {
  const t = useScreenT();
  const locale = useLocale();
  const router = useRouter();
  const { searchParams, navigate, setInPlace } = useBoardUrl();
  const { select } = useClubContext();
  const { filters, setFilters } = useBoardState();
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const [rolling, setRolling] = useState<Activity | null>(null);
  const [reportFor, setReportFor] = useState<number | null>(null);
  const [seriesFor, setSeriesFor] = useState<Activity | null>(null);
  const [saved, setSaved] = useState<Activity | null>(null);

  const view = readBoardView(searchParams?.get(VIEW_PARAM), defaultView);
  const month = calendarMonth(period, searchParams?.get(CALENDAR_MONTH_PARAM), today);
  const focus = sectionId !== null && sections.some((section) => section.id === sectionId) ? sectionId : null;
  const focusSection = sections.find((section) => section.id === focus) ?? null;

  const env = useMemo<BoardEnv>(
    () => ({
      locale,
      today,
      capabilities,
      sections: new Map(sections.map((section) => [section.id, section])),
      sectionMembers: new Map((sectionMembers ?? []).map((entry) => [entry.club_section_id, entry.members])),
      focus,
      // Read-only roles never reach the roll: the control is hidden and the roster is never asked for.
      onTakeRoll: (activity) => {
        if (!capabilities.attendance) return;
        setSaved(null);
        setRolling(activity);
      },
      onDelete: setDeleting,
      onOpenSeries: setSeriesFor,
      newHref: (target) => {
        const query = new URLSearchParams({ club: String(clubId) });
        if (target) query.set("section", String(target));
        return `${ACTIVITIES_BASE_PATH}/new?${query.toString()}`;
      },
    }),
    [locale, today, capabilities, sections, sectionMembers, focus, clubId],
  );
  const showReport = (target: number) => setReportFor(target);

  const scopeRows = useMemo(() => (focus === null ? rows : rowsOfSection(rows, focus)), [rows, focus]);
  const viewRows = useMemo(() => filterRows(scopeRows, filters, today), [scopeRows, filters, today]);
  const stats = useMemo(() => boardStats(scopeRows, focus, today), [scopeRows, focus, today]);
  const counts = useMemo(() => {
    if (state !== "data") return null;
    const map = new Map<number | "all", number>([["all", rows.length]]);
    for (const section of sections) map.set(section.id, rowsOfSection(rows, section.id).length);
    return map;
  }, [state, rows, sections]);
  const types = useMemo(() => {
    const byId = new Map<number, string>();
    for (const row of rows) {
      if (row.activity_type_id && row.activity_type?.name) byId.set(row.activity_type_id, row.activity_type.name);
    }
    return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [rows, locale]);

  const onView = (next: BoardView) => {
    rememberView(next);
    if (next !== view) setInPlace({ [VIEW_PARAM]: next }, "push");
  };
  const onKind = (kind: PeriodKind) => {
    const next = changePeriodKind(period, kind, today, view === "calendario" ? month : null);
    navigate({ [PERIOD_PARAM]: kind, [DATE_PARAM]: next.fecha, [CALENDAR_MONTH_PARAM]: next.cal });
  };
  const onShift = (delta: number) =>
    navigate({ [PERIOD_PARAM]: period.kind, [DATE_PARAM]: shiftPeriod(period, delta), [CALENDAR_MONTH_PARAM]: null });
  const onToday = () => {
    if (periodContains(period, today)) {
      // Already here: in the calendar, «Hoy» still brings back today's month.
      if (view === "calendario" && searchParams?.get(CALENDAR_MONTH_PARAM)) setInPlace({ [CALENDAR_MONTH_PARAM]: null }, "replace");
      return;
    }
    navigate({ [DATE_PARAM]: today, [CALENDAR_MONTH_PARAM]: null });
  };
  const onFocus = (target: number) => {
    select(clubId, target);
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const periodText = periodLabel(period, locale, t);
  const who = focusSection?.name ?? t("wholeClub");

  let content: ReactNode;
  if (sections.length === 0) {
    content = <EmptyState icon={CalendarDays} title={t("noSections")} />;
  } else if (state === "loading") {
    content = view === "calendario" ? <ActivitiesCalendarSkeleton locale={locale} /> : <TableSkeleton />;
  } else if (state === "error") {
    content = (
      <DataTableShell>
        <ErrorState kind={error?.kind} detail={error?.detail} description={t("errorLoad")} icon={CalendarDays} retry />
      </DataTableShell>
    );
  } else if (state === "empty") {
    content = (
      <EmptyState
        icon={CalendarDays}
        title={t("emptyClubTitle", { club: clubName })}
        description={t(view === "calendario" ? "emptyClubCalendar" : view === "lista" ? "emptyClubList" : "emptyClubSection")}
      >
        {capabilities.create ? (
          <Button asChild size="sm">
            <Link href={env.newHref(focus)}>
              <Plus aria-hidden />
              {t("newActivity")}
            </Link>
          </Button>
        ) : null}
      </EmptyState>
    );
  } else {
    const summary = (
      <ActivitiesSummary
        stats={stats}
        who={who}
        periodText={periodText}
        missingOnly={filters.missingOnly}
        onToggleMissing={() => setFilters({ missingOnly: !filters.missingOnly })}
      />
    );
    const report = <ReportControl sections={sections} focus={focus} onShowReport={showReport} />;
    let body: ReactNode;
    if (view === "calendario") {
      body = (
        <ActivitiesCalendar
          period={period}
          rows={viewRows}
          month={month}
          onMonth={(next) => setInPlace({ [CALENDAR_MONTH_PARAM]: next }, "replace")}
          footer={report}
        />
      );
    } else if (view === "lista") {
      body = <ListView rows={viewRows} period={period} scope={focusSection?.name ?? clubName} periodText={periodText} report={report} />;
    } else {
      body = (
        <ActivitiesSectionBlocks
          sections={focusSection ? [focusSection] : sections}
          rows={rows}
          upcoming={upcoming}
          period={period}
          focused={focusSection !== null}
          onFocus={onFocus}
          onShowReport={showReport}
        />
      );
    }
    content = (
      <>
        {summary}
        {body}
      </>
    );
  }

  return (
    <BoardEnvProvider value={env}>
      <div className="space-y-5" data-view={view}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {/* A server-rendered element reaches the client unvalidated: as a sibling in this list
              React warns about its missing key, so it gets a slot of its own. */}
          {contextBar ? <div className="contents">{contextBar}</div> : null}
          <SectionTabs clubId={clubId} sections={sections} sectionId={focus} counts={counts} />
          <ViewSwitch view={view} onView={onView} />
        </div>
        <PeriodBar period={period} today={today} types={types} onKind={onKind} onShift={onShift} onToday={onToday} />
        <div className="space-y-6">{content}</div>
      </div>
      <DeleteActivityDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        activity={deleting}
        today={today}
        onOpenSeries={capabilities.delete ? setSeriesFor : undefined}
        onSuccess={() => {
          setDeleting(null);
          router.refresh();
        }}
      />
      {capabilities.attendance ? (
        <RollSheet
          activity={rolling}
          sections={env.sections}
          onOpenChange={(open) => {
            if (!open) setRolling(null);
          }}
          onSaved={(activity) => {
            setRolling(null);
            setSaved(activity);
            router.refresh();
          }}
        />
      ) : null}
      <ActivityReportSheet
        section={sections.find((section) => section.id === reportFor) ?? null}
        clubName={clubName}
        period={period}
        periodText={periodText}
        rows={rows}
        today={today}
        onOpenChange={(open) => {
          if (!open) setReportFor(null);
        }}
      />
      <ActivitySeriesSheet
        activity={seriesFor}
        clubId={clubId}
        sectionName={
          seriesFor
            ? isJoint(seriesFor)
              ? t("jointAll")
              : (env.sections.get(sectionsOf(seriesFor)[0] ?? 0)?.name ?? "")
            : ""
        }
        canCreate={capabilities.create}
        canDelete={capabilities.delete}
        today={today}
        onOpenChange={(open) => {
          if (!open) setSeriesFor(null);
        }}
        onChanged={() => router.refresh()}
      />
      {saved && state === "data" ? (
        <NextMissingBar
          saved={saved}
          rows={scopeRows}
          today={today}
          where={
            focusSection
              ? t("nextWhereIn", { kind: period.kind, section: focusSection.name })
              : t("nextWhere", { kind: period.kind })
          }
          onNext={(next) => {
            setSaved(null);
            setRolling(next);
          }}
          onDismiss={() => setSaved(null)}
        />
      ) : null}
    </BoardEnvProvider>
  );
}

function ListView({
  rows: listRows,
  period: listPeriod,
  scope,
  periodText: listPeriodText,
  report,
}: {
  rows: Activity[];
  period: Period;
  scope: string;
  periodText: string;
  report: ReactNode;
}) {
  const t = useScreenT();
  const { focus, today, locale } = useBoardEnv();
  const { filters, sort, setSort } = useBoardState();
  if (listRows.length === 0) return <FilteredEmpty period={listPeriod} />;
  const sorted = sortRows(listRows, sort, focus, today, locale);
  const order = !sort
    ? t("orderDate")
    : sort.key === "fecha"
      ? t("orderDateDesc")
      : sort.key === "nombre"
        ? sort.dir === 1
          ? t("orderName")
          : t("orderNameDesc")
        : sort.dir === 1
          ? t("orderAttAsc")
          : t("orderAttDesc");
  return (
    <DataTableShell>
      <ListTable
        rows={sorted}
        sort={sort}
        onSort={(key) => setSort(nextSort(sort, key))}
        monthRows={!sort && listPeriod.kind !== "mes"}
        caption={t("tableCaption", { scope, period: listPeriodText })}
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2 text-sm text-muted-foreground">
        <span>
          {t("listFoot", {
            count: filters.missingOnly ? t("countMissing", { count: listRows.length }) : t("countActivities", { count: listRows.length }),
            order,
          })}
          {sort ? (
            <>
              {" · "}
              <button
                type="button"
                onClick={() => setSort(null)}
                className="font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                {t("resetSort")}
              </button>
            </>
          ) : null}
        </span>
        {report}
      </div>
    </DataTableShell>
  );
}

/** Empty «Lista»: nothing missing, nothing matching, or nothing in the period. */
function FilteredEmpty({ period }: { period: Period }) {
  const t = useScreenT();
  const env = useBoardEnv();
  const { filters, clearFilters } = useBoardState();
  const onlyMissing = filters.missingOnly && !filters.query && filters.typeId === null;
  if (onlyMissing) {
    const who = env.focus !== null ? (env.sections.get(env.focus)?.name ?? "") : t("theClub");
    return (
      <EmptyState
        icon={CheckCircle2}
        title={t("emptyMissingTitle", { who, kind: period.kind })}
        description={t("emptyMissingText")}
      />
    );
  }
  if (hasFilters(filters)) {
    return (
      <EmptyState icon={Search} variant="no-results" title={t("emptyFilteredTitle")} description={t("emptyFilteredText")}>
        <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
          {t("clearFilters")}
        </Button>
      </EmptyState>
    );
  }
  return (
    <EmptyState
      icon={CalendarDays}
      title={t("emptyPeriodTitle", { kind: period.kind })}
      description={t("emptyPeriodText", { kind: period.kind })}
    >
      {env.capabilities.create ? (
        <Button asChild variant="outline" size="sm">
          <Link href={env.newHref(env.focus)}>
            <Plus aria-hidden />
            {t("newActivity")}
          </Link>
        </Button>
      ) : null}
    </EmptyState>
  );
}
