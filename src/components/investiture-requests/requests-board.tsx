"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, type KeyboardEvent, type MouseEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SectionLogo } from "@/components/materials/section-logo";
import { cn } from "@/lib/utils";
import type { InvestitureRequest } from "@/lib/api/investiture-requests";
import {
  agendaDay,
  buildAgenda,
  buildSections,
  instantDay,
  countPeople,
  daysBetween,
  daysSincePresented,
  orderOf,
  pastorNames,
  resolvedParts,
  toOrderEntries,
  type AgendaDayGroup,
  type ListView,
  type OrderEntry,
  type RequestsTab,
  type SectionGroup,
  type ViewerKind,
  type WindowStatus,
} from "./agenda-model";
import { useDayLabels } from "./use-day-labels";

type ListTranslator = ReturnType<typeof useTranslations<"queues.investitures.list">>;

const BASE_PATH = "/dashboard/investiture-requests";

// One grid for header and rows. Under 640px a row is two lines: the club and
// the action first, the details below.
const GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[1.75rem_minmax(0,1.6fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.2fr)_5.5rem]";

export interface RequestsBoardProps {
  view: ListView;
  tab: RequestsTab;
  /** Requests of the tab with the filters already applied. */
  requests: InvestitureRequest[];
  today: string;
  window: WindowStatus | null;
  viewer: ViewerKind;
  currentYear: number | null;
  /** Called with the order shown, so the detail can walk the same sequence. */
  onOrder?: (entries: OrderEntry[]) => void;
}

export function RequestsBoard({
  view,
  tab,
  requests,
  today,
  window,
  viewer,
  currentYear,
  onOrder,
}: RequestsBoardProps) {
  const t = useTranslations("queues.investitures.list");
  const router = useRouter();
  const labels = useDayLabels(currentYear);
  const containerRef = useRef<HTMLDivElement>(null);

  const items = useMemo(
    () =>
      view === "agenda"
        ? buildAgenda(requests, tab, { today, window })
        : buildSections(requests, tab),
    [view, requests, tab, today, window],
  );

  const orderIds = useMemo(() => orderOf(items), [items]);
  const orderKey = orderIds.join("|");
  useEffect(() => {
    const byId = new Map(requests.map((request) => [request.request_id, request]));
    const ordered = orderKey
      .split("|")
      .filter(Boolean)
      .map((id) => byId.get(id))
      .filter((request): request is InvestitureRequest => Boolean(request));
    onOrder?.(toOrderEntries(ordered));
  }, [orderKey, requests, onOrder]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const list = Array.from(
      containerRef.current?.querySelectorAll<HTMLElement>("[data-request-row]") ?? [],
    );
    if (list.length === 0) return;
    const current = list.findIndex((row) => row === target.closest("[data-request-row]"));
    if (event.key === "j" || event.key === "k") {
      event.preventDefault();
      const step = event.key === "j" ? 1 : -1;
      const next = current < 0 ? 0 : Math.min(list.length - 1, Math.max(0, current + step));
      list[next]?.focus();
      list[next]?.scrollIntoView?.({ block: "nearest" });
    } else if (event.key === "Enter" && current >= 0 && target === list[current]) {
      event.preventDefault();
      router.push(list[current].dataset.href ?? BASE_PATH);
    }
  }

  const firstId = orderIds[0] ?? null;
  const thirdHeader = view === "section" ? t("columns.investiture") : t("columns.district");

  return (
    // The table keyboard handler lives on the container; the rows are the stops.
    <div
      ref={containerRef}
      role="table"
      aria-label={tab === "pending" ? t("tableLabel.pending") : t("tableLabel.resolved")}
      onKeyDown={onKeyDown}
      className="overflow-hidden rounded-xl border border-transparent bg-card shadow-card"
    >
      <div role="rowgroup" className="hidden sm:block">
        <div role="row" className={cn(GRID, "border-b px-3 py-2.5 text-xs text-muted-foreground")}>
          <span role="columnheader">
            <span className="sr-only">{t("columns.logo")}</span>
          </span>
          <span role="columnheader">{t("columns.where")}</span>
          <span role="columnheader">{thirdHeader}</span>
          <span role="columnheader">{tab === "pending" ? t("columns.people") : t("columns.result")}</span>
          <span role="columnheader">
            {tab === "pending" ? t("columns.presented") : t("columns.resolved")}
          </span>
          <span role="columnheader" className="text-right">
            <span className="sr-only">{t("columns.action")}</span>
          </span>
        </div>
      </div>
      <div role="rowgroup">
        {items.map((item) => {
          if (item.kind === "today") {
            return (
              <MarkerLine key="today" tone="today" text={t("lines.today", { date: labels.long(item.date) })} />
            );
          }
          if (item.kind === "window") {
            return (
              <MarkerLine
                key="window"
                tone={item.closed ? "closed" : "window"}
                text={t(item.closed ? "lines.windowClosed" : "lines.windowOpen", {
                  date: labels.long(item.date),
                })}
                note={t(item.closed ? "lines.windowClosedNote" : "lines.windowOpenNote")}
              />
            );
          }
          if (item.kind === "day") {
            return (
              <DayGroup
                key={item.date}
                group={item}
                tab={tab}
                today={today}
                window={window}
                viewer={viewer}
                currentYear={currentYear}
                firstId={firstId}
              />
            );
          }
          return (
            <SectionBlock
              key={item.key}
              group={item}
              tab={tab}
              today={today}
              viewer={viewer}
              currentYear={currentYear}
              firstId={firstId}
            />
          );
        })}
      </div>
    </div>
  );
}

// ─── Lines and headers ───────────────────────────────────────────────────────

function MarkerLine({
  tone,
  text,
  note,
}: {
  tone: "today" | "window" | "closed";
  text: string;
  note?: string;
}) {
  return (
    <div
      role="row"
      data-marker={tone}
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-0.5 border-b px-3 py-2 text-[13px]",
        tone === "today" && "bg-primary-soft text-primary-soft-foreground",
        tone === "window" && "bg-warning/10 text-foreground",
        tone === "closed" && "bg-destructive/10 text-destructive",
      )}
    >
      <span role="cell" className="font-medium">
        {text}
      </span>
      {note ? (
        <span role="cell" className="text-muted-foreground">
          {note}
        </span>
      ) : null}
    </div>
  );
}

function DayGroup({
  group,
  tab,
  today,
  window,
  viewer,
  currentYear,
  firstId,
}: {
  group: AgendaDayGroup;
  tab: RequestsTab;
  today: string;
  window: WindowStatus | null;
  viewer: ViewerKind;
  currentYear: number | null;
  firstId: string | null;
}) {
  const t = useTranslations("queues.investitures.list");
  const labels = useDayLabels(currentYear);
  const rel = labels.rel(group.offset);
  const windowEnd = window?.end ?? null;

  return (
    <div role="rowgroup" data-day={group.date}>
      <div
        role="row"
        className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b bg-muted/50 px-3 py-2"
      >
        <span role="cell" className="font-semibold text-sm tabular-nums">
          {labels.long(group.date)}
        </span>
        <span
          role="cell"
          className={cn("text-[13px] tabular-nums", group.overdue ? "font-medium text-destructive" : "text-muted-foreground")}
        >
          {group.overdue ? t("day.overdue", { rel }) : rel}
        </span>
        <span role="cell" className="text-[13px] text-muted-foreground tabular-nums">
          {t("day.people", { count: group.people })}
        </span>
        {group.afterWindow ? (
          <span role="cell" className="text-[13px] text-muted-foreground">
            {window?.kind === "closed" || !windowEnd
              ? t("day.afterWindowClosed")
              : t("day.afterWindow", { date: labels.long(windowEnd) })}
          </span>
        ) : null}
      </div>
      {group.rows.map((request) => (
        <RequestRow
          key={request.request_id}
          request={request}
          tab={tab}
          view="agenda"
          today={today}
          viewer={viewer}
          currentYear={currentYear}
          tabbable={request.request_id === firstId}
        />
      ))}
    </div>
  );
}

function SectionBlock({
  group,
  tab,
  today,
  viewer,
  currentYear,
  firstId,
}: {
  group: SectionGroup;
  tab: RequestsTab;
  today: string;
  viewer: ViewerKind;
  currentYear: number | null;
  firstId: string | null;
}) {
  const t = useTranslations("queues.investitures.list");
  const authors = authorsLine(group.rows[0], viewer, t, useLocale());

  return (
    <div role="rowgroup" data-district={group.key}>
      <div
        role="row"
        className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b bg-muted/50 px-3 py-2"
      >
        <span role="cell" className="font-semibold text-sm">
          {group.districtName || t("cells.noValue")}
        </span>
        {authors ? (
          <span role="cell" className="text-[13px] text-muted-foreground">
            {authors}
          </span>
        ) : null}
        <span role="cell" className="text-[13px] text-muted-foreground tabular-nums">
          {t("day.people", { count: group.people })}
        </span>
      </div>
      {group.rows.map((request) => (
        <RequestRow
          key={request.request_id}
          request={request}
          tab={tab}
          view="section"
          today={today}
          viewer={viewer}
          currentYear={currentYear}
          tabbable={request.request_id === firstId}
        />
      ))}
    </div>
  );
}

/** «Autorizan: tú y Ptr. X», from the angle of whoever is looking. */
function authorsLine(
  request: InvestitureRequest | undefined,
  viewer: ViewerKind,
  t: ListTranslator,
  locale: string,
): string | null {
  if (!request?.authorizers) return null;
  const pastors = pastorNames(request);
  if (viewer === "pastor") return t("cells.youPastor");
  if (pastors.length === 0) return viewer === "field" ? t("authors.youAndField") : t("authors.noPastor");
  const list = new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(pastors);
  return viewer === "field"
    ? t("authors.fieldAndPastors", { pastors: list })
    : t("authors.otherAndPastors", { pastors: list });
}

// ─── Row ─────────────────────────────────────────────────────────────────────

function RequestRow({
  request,
  tab,
  view,
  today,
  viewer,
  currentYear,
  tabbable,
}: {
  request: InvestitureRequest;
  tab: RequestsTab;
  view: ListView;
  today: string;
  viewer: ViewerKind;
  currentYear: number | null;
  tabbable: boolean;
}) {
  const t = useTranslations("queues.investitures.list");
  const locale = useLocale();
  const router = useRouter();
  const labels = useDayLabels(currentYear);
  const href = `${BASE_PATH}/${encodeURIComponent(request.request_id)}`;
  const counts = countPeople(request);
  const date = agendaDay(request);
  const noValue = t("cells.noValue");

  const second =
    view === "section"
      ? date
        ? `${labels.short(date)} · ${labels.rel(daysBetween(today, date))}`
        : noValue
      : authorsLine(request, viewer, t, locale);

  const created = daysSincePresented(request.created_at, today);
  const presenter = request.created_by?.name?.trim() || noValue;

  function open(event: MouseEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("a, button, input, label")) return;
    router.push(href);
  }

  const action = tab === "pending" ? t("cells.decide") : t("cells.view");

  return (
    <div
      role="row"
      data-request-row
      data-href={href}
      tabIndex={tabbable ? 0 : -1}
      onClick={open}
      className={cn(
        GRID,
        "cursor-pointer gap-y-1 border-b px-3 py-3 outline-none transition-colors last:border-b-0 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50 sm:gap-y-0",
      )}
    >
      <span role="cell" className="hidden sm:flex">
        <SectionLogo clubTypeName={request.section_name} size={20} />
      </span>
      <span role="cell" className="col-start-1 row-start-1 flex min-w-0 items-center gap-2 font-medium sm:col-auto sm:row-auto">
        <span className="sm:hidden">
          <SectionLogo clubTypeName={request.section_name} size={18} />
        </span>
        <span className="truncate">
          {request.club_name ?? noValue}
          {request.section_name ? <span className="font-normal text-muted-foreground"> · {request.section_name}</span> : null}
        </span>
      </span>
      <span role="cell" className="col-start-2 row-start-1 flex justify-end sm:col-auto sm:row-auto sm:order-last">
        <Button asChild variant={tab === "pending" ? "default" : "outline"} size="sm" className="min-h-10 sm:min-h-8">
          <Link href={href}>{action}</Link>
        </Button>
      </span>
      <div className="col-span-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground sm:contents sm:text-sm">
        <span role="cell" className="min-w-0 sm:flex sm:flex-col">
          <span className="text-foreground sm:truncate">
            {view === "section" ? (second ?? noValue) : (request.district_name ?? noValue)}
          </span>
          {view === "agenda" && second ? <span className="text-[13px] text-muted-foreground sm:truncate"> {second}</span> : null}
        </span>
        <span role="cell" className="tabular-nums">
          {tab === "pending" ? (
            <span className="text-foreground">
              {t.rich("cells.toDecide", {
                pending: counts.pending,
                total: counts.total || counts.pending,
                b: (chunks) => <b className="font-semibold">{chunks}</b>,
              })}
            </span>
          ) : (
            <span className="text-foreground">
              {resolvedParts(counts)
                .map((part) => resultLabel(t, part.key, part.count))
                .join(" · ") || noValue}
            </span>
          )}
        </span>
        <span role="cell" className="tabular-nums">
          {tab === "pending" ? (
            <>
              <span className="text-foreground">{presenter}</span>
              {created !== null ? <span> · {t("cells.ago", { days: created })}</span> : null}
            </>
          ) : (
            <span className="text-foreground">
              {instantDay(request.last_resolved_at)
                ? t("cells.resolvedOn", { date: labels.short(instantDay(request.last_resolved_at)) })
                : noValue}
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

function resultLabel(
  t: ListTranslator,
  key: "invested" | "rejected" | "system" | "removed" | "closedYear",
  count: number,
): string {
  switch (key) {
    case "invested":
      return t("cells.result.invested", { count });
    case "rejected":
      return t("cells.result.rejected", { count });
    case "system":
      return t("cells.result.system", { count });
    case "removed":
      return t("cells.result.removed", { count });
    default:
      return t("cells.result.closedYear", { count });
  }
}
