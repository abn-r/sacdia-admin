"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bell, ChevronDown, ChevronRight, Filter, Plus, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { InlineNotice } from "@/components/shared/inline-notice";
import { Segmented } from "@/components/shared/segmented";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  getNotificationSends,
  type AutoSendRow,
  type ManualSendRow,
  type NotificationDaysWindow,
  type NotificationOrigin,
  type NotificationSendsResponse,
} from "@/lib/api/notifications";
import { capitalize, dayRelation, formatDayName, formatTime } from "@/lib/notifications/display";
import {
  SEARCH_MAX,
  SENDS_DAY_STEP,
  autoKeyOf,
  countRows,
  groupSendDays,
  hasActiveSendsFilters,
  mergeSendDays,
  navigationOrder,
  parseAutoKey,
  parseSendParam,
  sendsFiltersKey,
  toSendsQuery,
  writeSendsFilters,
  DEFAULT_SENDS_FILTERS,
  type SendsDayGroup,
  type SendsDestFilter,
  type SendsFilters,
} from "@/lib/notifications/sends-view";
import { cn } from "@/lib/utils";
import { AutoSheet } from "./auto-sheet";
import { useDestText } from "./dest-text";
import { ReadShare, RowIcon, categoryIcon, destIcon, useNumber } from "./notification-bits";
import { SendSheet } from "./send-sheet";
import { useSourceText } from "./source-text";
import { useUrlParams } from "./use-url-params";

const DEBOUNCE_MS = 300;
const ROW_GRID =
  "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 md:grid-cols-[auto_minmax(0,1fr)_11rem_6rem_7.5rem]";

type ListData = Pick<NotificationSendsResponse, "days" | "next_before" | "remaining_days">;

/**
 * «Envíos» (contract §5.3, mockup `v3.js:143-273`): day-grouped manual sends
 * with the day's automatic notices folded in one row; each opens a side sheet
 * whose address lives in the URL (`?send=`, `?auto=`).
 */
export function SendsView({
  initial,
  initialError,
  initialFilters,
  today,
  place,
  isSystem,
  canCompose,
  canConfigureNotices,
}: {
  initial: NotificationSendsResponse | null;
  initialError: ReturnType<typeof errorStateFromError> | null;
  initialFilters: SendsFilters;
  /** `YYYY-MM-DD` in America/Mexico_City, computed on the server. */
  today: string;
  place: string;
  isSystem: boolean;
  canCompose: boolean;
  canConfigureNotices: boolean;
}) {
  const t = useTranslations("notifications.list");
  const tt = useTranslations("notifications.toolbar");
  const { params, write } = useUrlParams();

  const [filters, setFilters] = useState<SendsFilters>(initialFilters);
  const [search, setSearch] = useState(initialFilters.q);
  const [data, setData] = useState<ListData | null>(initial);
  const [failure, setFailure] = useState(initialError);
  const [fetching, setFetching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [openDays, setOpenDays] = useState<ReadonlySet<string>>(() => new Set());
  const [loadedKey, setLoadedKey] = useState(() => sendsFiltersKey(initialFilters));
  const request = useRef(0);

  // A new server render (after a send or a refresh) replaces what the client holds.
  const [seenInitial, setSeenInitial] = useState(initial);
  if (initial !== seenInitial) {
    setSeenInitial(initial);
    setData(initial);
    setFailure(initialError);
    setFilters(initialFilters);
    setSearch(initialFilters.q);
    setLoadedKey(sendsFiltersKey(initialFilters));
  }

  const key = sendsFiltersKey(filters);
  useEffect(() => {
    if (key === loadedKey) return;
    const id = ++request.current;
    setFetching(true);
    getNotificationSends(toSendsQuery(filters))
      .then((next) => {
        if (id !== request.current) return;
        setLoadedKey(key);
        setData(next);
        setFailure(null);
        setMoreFailed(false);
      })
      .catch((error: unknown) => {
        if (id !== request.current) return;
        setFailure(errorStateFromError(error));
      })
      .finally(() => {
        if (id === request.current) setFetching(false);
      });
  }, [filters, key, loadedKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const q = search.trim().slice(0, SEARCH_MAX);
      setFilters((current) => (current.q === q ? current : { ...current, q }));
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  const updateFilters = useCallback(
    (patch: Partial<SendsFilters>) => {
      const next = { ...filters, ...patch };
      setFilters(next);
      const url = writeSendsFilters(new URLSearchParams(window.location.search), next);
      write(Object.fromEntries(["origin", "dest", "days", "q"].map((k) => [k, url.get(k)])));
    },
    [filters, write],
  );

  // Keep the URL in step with the debounced search.
  useEffect(() => {
    const current = new URLSearchParams(window.location.search).get("q") ?? "";
    if (current !== filters.q) write({ q: filters.q || null });
  }, [filters.q, write]);

  const groups = useMemo(() => groupSendDays(data?.days ?? []), [data]);
  const order = useMemo(() => navigationOrder(groups), [groups]);

  const sendId = parseSendParam(params.get("send"));
  const autoKey = sendId === null ? parseAutoKey(params.get("auto")) : null;
  const autoId = autoKey ? autoKeyOf(autoKey) : null;

  // The open automatic group must be visible: unfold its day.
  const [unfoldedFor, setUnfoldedFor] = useState<string | null>(null);
  if (autoKey && unfoldedFor !== autoId) {
    setUnfoldedFor(autoId);
    if (!openDays.has(autoKey.day)) setOpenDays((current) => new Set(current).add(autoKey.day));
  }

  const openSend = useCallback(
    (id: string | null) => write({ send: id, auto: null }, id && sendId === null && !autoKey ? "push" : "replace"),
    [write, sendId, autoKey],
  );
  const openAuto = useCallback(
    (id: string | null) => write({ auto: id, send: null }, id && sendId === null && !autoKey ? "push" : "replace"),
    [write, sendId, autoKey],
  );
  const close = useCallback(() => write({ send: null, auto: null }), [write]);

  const sendNav = useQueueNavigation(order.manual, sendId === null ? null : String(sendId), openSend);
  const autoNav = useQueueNavigation(order.auto, autoId, openAuto);

  async function loadMore() {
    if (!data?.next_before) return;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const next = await getNotificationSends(toSendsQuery(filters, data.next_before));
      setData((current) =>
        current
          ? {
              days: mergeSendDays(current.days, next.days),
              next_before: next.next_before,
              remaining_days: next.remaining_days,
            }
          : next,
      );
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }

  const counts = countRows(groups);
  const total = filters.origin === "manual" ? counts.manual : filters.origin === "auto" ? counts.auto : counts.manual + counts.auto;
  const listTitle =
    filters.origin === "auto" ? t("titleAuto") : filters.origin === "all" ? t("titleAll") : t("titleManual");
  const filtered = hasActiveSendsFilters(filters);

  function clearFilters() {
    setSearch("");
    updateFilters({ ...DEFAULT_SENDS_FILTERS });
  }

  let list: React.ReactNode;
  if (failure && !data) {
    list = <ErrorState kind={failure.kind} detail={failure.detail} variant="inline" title={t("errorTitle")} retry />;
  } else if (!data || groups.length === 0) {
    list = filtered ? (
      <EmptyState icon={Filter} variant="no-results" title={t("emptyFilteredTitle")} description={t("emptyFilteredText")}>
        <Button type="button" variant="outline" onClick={clearFilters}>
          {t("clearFilters")}
        </Button>
      </EmptyState>
    ) : (
      <EmptyState
        icon={Bell}
        title={t("emptyTitle")}
        description={canCompose ? t("emptySender") : t("emptyReader")}
      >
        {canCompose ? (
          <Button asChild>
            <Link href="/dashboard/notifications/new">
              <Plus aria-hidden />
              {t("newAction")}
            </Link>
          </Button>
        ) : null}
      </EmptyState>
    );
  } else {
    const remaining = data.remaining_days;
    list = (
      <div className="rounded-xl bg-card shadow-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {listTitle} <span className="font-normal text-muted-foreground tabular-nums">{total}</span>
          </h2>
          <p aria-hidden className="hidden text-xs text-muted-foreground sm:block">
            {t("keysHint")}
          </p>
        </div>
        <div aria-hidden className={cn(ROW_GRID, "hidden border-b px-4 py-2 text-xs text-muted-foreground md:grid")}>
          <span className="w-8" />
          <span>{t("colNotification")}</span>
          <span>{t("colSentBy")}</span>
          <span className="text-right">{t("colPeople")}</span>
          <span className="text-right">{t("colRead")}</span>
        </div>
        {failure ? (
          <div className="px-4 pt-3">
            <InlineNotice>{t("refreshError")}</InlineNotice>
          </div>
        ) : null}
        <ul aria-busy={fetching} className={cn("px-2 pb-2", fetching && "opacity-60")}>
          {groups.map((group) => (
            <DayBlock
              key={group.day}
              group={group}
              today={today}
              open={openDays.has(group.day)}
              onToggle={() =>
                setOpenDays((current) => {
                  const next = new Set(current);
                  if (next.has(group.day)) next.delete(group.day);
                  else next.add(group.day);
                  return next;
                })
              }
              selectedSend={sendId}
              selectedAuto={autoId}
              onOpenSend={(id) => openSend(String(id))}
              onOpenAuto={(id) => openAuto(id)}
            />
          ))}
          {data.next_before ? (
            <li className="px-2 pt-2">
              <Button type="button" variant="ghost" loading={loadingMore} onClick={() => void loadMore()}>
                <ChevronDown aria-hidden />
                {t("more", { count: Math.min(remaining || SENDS_DAY_STEP, SENDS_DAY_STEP) })}
                {remaining > 0 ? (
                  <span className="font-normal text-muted-foreground">· {t("remaining", { count: remaining })}</span>
                ) : null}
              </Button>
              {moreFailed ? <p role="alert" className="px-3 text-sm text-destructive">{t("moreError")}</p> : null}
            </li>
          ) : null}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex w-full flex-col gap-1.5 sm:w-64">
          <Label htmlFor="notifications-search">{tt("search")}</Label>
          <InputGroup>
            <InputGroupAddon>
              <Search className="size-4" aria-hidden />
            </InputGroupAddon>
            <InputGroupInput
              id="notifications-search"
              type="search"
              maxLength={SEARCH_MAX}
              placeholder={tt("searchPlaceholder")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </InputGroup>
        </div>
        <div className="flex flex-col gap-1.5">
          <span id="notifications-origin" className="text-sm leading-none font-medium">
            {tt("origin")}
          </span>
          <Segmented<NotificationOrigin>
            labelledBy="notifications-origin"
            value={filters.origin}
            onChange={(origin) => updateFilters({ origin })}
            options={[
              { value: "manual", label: tt("originManual") },
              { value: "all", label: tt("originAll") },
              { value: "auto", label: tt("originAuto") },
            ]}
          />
        </div>
        {filters.origin === "auto" ? null : (
          <div className="flex w-full flex-col gap-1.5 sm:w-48">
            <Label htmlFor="notifications-dest">{tt("dest")}</Label>
            <Select value={filters.dest} onValueChange={(value) => updateFilters({ dest: value as SendsDestFilter })}>
              <SelectTrigger id="notifications-dest" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">{tt("destAny")}</SelectItem>
                <SelectItem value="user">{tt("destUser")}</SelectItem>
                <SelectItem value="territory_role">{tt("destTerritory")}</SelectItem>
                <SelectItem value="all">{tt("destAll")}</SelectItem>
                <SelectItem value="club_section">{tt("destClubSection")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="flex w-full flex-col gap-1.5 sm:w-48">
          <Label htmlFor="notifications-days">{tt("date")}</Label>
          <Select
            value={String(filters.days)}
            onValueChange={(value) => updateFilters({ days: Number(value) as NotificationDaysWindow })}
          >
            <SelectTrigger id="notifications-days" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">{tt("days7")}</SelectItem>
              <SelectItem value="30">{tt("days30")}</SelectItem>
              <SelectItem value="90">{tt("days90")}</SelectItem>
              <SelectItem value="0">{tt("days0")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {list}

      <SendSheet logId={sendId} onClose={close} navigation={sendNav} canDuplicate={canCompose} />
      <AutoSheet
        autoKey={autoKey}
        onClose={close}
        navigation={autoNav}
        place={place}
        isSystem={isSystem}
        canConfigure={canConfigureNotices}
      />
    </div>
  );
}

function DayBlock({
  group,
  today,
  open,
  onToggle,
  selectedSend,
  selectedAuto,
  onOpenSend,
  onOpenAuto,
}: {
  group: SendsDayGroup;
  today: string;
  open: boolean;
  onToggle: () => void;
  selectedSend: number | null;
  selectedAuto: string | null;
  onOpenSend: (id: number) => void;
  onOpenAuto: (groupKey: string) => void;
}) {
  const t = useTranslations("notifications.list");
  const locale = useLocale();
  const { n } = useNumber();
  const sourceText = useSourceText();
  const relation = dayRelation(group.day, today);
  const name = formatDayName(group.day, locale, today);
  const heading =
    relation === "today" ? t("today", { day: name }) : relation === "yesterday" ? t("yesterday", { day: name }) : capitalize(name);
  const autoPeople = group.auto.reduce((sum, row) => sum + row.people, 0);
  const autoRead = group.auto.reduce((sum, row) => sum + row.read, 0);
  const names = [...new Set(group.auto.map((row) => sourceText(row.source, row.title).label))];
  const listId = `auto-${group.day}`;

  return (
    <li>
      <div className="flex items-baseline justify-between px-2 pt-4 pb-1">
        <h3 className="text-sm font-semibold text-foreground">{heading}</h3>
        {group.manual.length > 1 ? (
          <span className="text-xs text-muted-foreground">{t("dayCount", { count: group.manual.length })}</span>
        ) : null}
      </div>
      <ul>
        {group.manual.map((row) => (
          <ManualRow key={row.log_id} row={row} current={selectedSend === row.log_id} onOpen={() => onOpenSend(row.log_id)} />
        ))}
        {group.auto.length > 0 ? (
          <li>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={listId}
              onClick={onToggle}
              className={cn(ROW_GRID, "w-full rounded-lg px-2 py-2.5 text-left outline-none hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50")}
            >
              <span aria-hidden className="grid size-8 place-items-center text-muted-foreground">
                {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-muted-foreground">
                  {t("autoGroup")} <span className="font-normal">· {t("autoCount", { count: group.auto.length })}</span>
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {names.length > 2
                    ? t("namesMore", { names: names.slice(0, 2).join(", "), count: names.length - 2 })
                    : names.join(", ")}
                </span>
              </span>
              <SenderCell name={t("system")} sub={t("automatic")} />
              <span className="hidden text-right text-sm text-foreground tabular-nums md:block">{n(autoPeople)}</span>
              <span className="flex justify-end">
                <ReadShare read={autoRead} total={autoPeople} />
              </span>
            </button>
            <ul id={listId} hidden={!open} className="md:pl-4">
              {open
                ? group.auto.map((row) => (
                    <AutoRow
                      key={row.group_key}
                      row={row}
                      current={selectedAuto === row.group_key}
                      onOpen={() => onOpenAuto(row.group_key)}
                    />
                  ))
                : null}
            </ul>
          </li>
        ) : null}
      </ul>
    </li>
  );
}

function SenderCell({ name, sub }: { name: string; sub?: string }) {
  return (
    <span className="hidden min-w-0 flex-col md:flex">
      <span className="truncate text-sm text-foreground">{name}</span>
      {sub ? <span className="truncate text-xs text-muted-foreground tabular-nums">{sub}</span> : null}
    </span>
  );
}

const ROW_BUTTON =
  "w-full rounded-lg px-2 py-2.5 text-left outline-none hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current=true]:bg-muted";

function ManualRow({ row, current, onOpen }: { row: ManualSendRow; current: boolean; onOpen: () => void }) {
  const t = useTranslations("notifications.list");
  const locale = useLocale();
  const destText = useDestText();
  const { n } = useNumber();
  const time = formatTime(row.created_at, locale);
  return (
    <li>
      <button type="button" aria-current={current} onClick={onOpen} className={cn(ROW_GRID, ROW_BUTTON)}>
        <RowIcon icon={destIcon(row.dest.kind)} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-foreground">{row.title}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {destText(row.dest).short}
            <span className="tabular-nums md:hidden"> · {time}</span>
          </span>
        </span>
        <SenderCell name={row.sent_by?.name ?? t("unknownSender")} sub={time} />
        <span className="hidden text-right text-sm text-foreground tabular-nums md:block">{n(row.people)}</span>
        <span className="flex justify-end">
          <ReadShare read={row.read} total={row.people} queued={row.queued} />
        </span>
      </button>
    </li>
  );
}

function AutoRow({ row, current, onOpen }: { row: AutoSendRow; current: boolean; onOpen: () => void }) {
  const t = useTranslations("notifications.list");
  const sourceText = useSourceText();
  const { n } = useNumber();
  const words = sourceText(row.source, row.title);
  return (
    <li>
      <button type="button" aria-current={current} onClick={onOpen} className={cn(ROW_GRID, ROW_BUTTON)}>
        <RowIcon icon={categoryIcon(row.category)} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-foreground">{words.label}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {words.when ?? t("autoSends", { count: row.sends })}
          </span>
        </span>
        <SenderCell name={t("automatic")} sub={t("autoSends", { count: row.sends })} />
        <span className="hidden text-right text-sm text-foreground tabular-nums md:block">{n(row.people)}</span>
        <span className="flex justify-end">
          <ReadShare read={row.read} total={row.people} />
        </span>
      </button>
    </li>
  );
}

