"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight, Building2, History } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ChipCount, FilterChip } from "@/components/clubs/detail/filter-chip";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/users/user-avatar";
import { getClubHistoryFromClient, type ClubHistoryItem } from "@/lib/api/club-detail";
import { formatAuditActorName } from "@/lib/api/audit-logs";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import { useRoleLabel } from "@/lib/auth/role-labels";
import {
  filterHistoryItems,
  groupHistoryByDay,
  historyEventKey,
  historyMessage,
  historySectionCounts,
  historySectionKey,
  type HistoryType,
} from "@/lib/clubs/detail-history";
import { sectionLogoSrc } from "@/lib/clubs/detail-members";
import {
  SACDIA_DISPLAY_TIMEZONE,
  localeToBcp47,
  todayInDisplayZone,
  useFormatCurrency,
  useFormatNumber,
} from "@/lib/format-locale";
import type { SectionMembersGroup } from "@/lib/clubs/types";

interface HistoryTabProps {
  clubId: number;
  sections: SectionMembersGroup[];
  /** Override for tests; defaults to today in the display zone. */
  today?: string;
}

const PAGE_SIZE = 25;
const TYPES: HistoryType[] = ["role", "section", "club"];

function shiftDay(day: string, delta: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + delta)).toISOString().slice(0, 10);
}

/**
 * The club's activity, newest first and grouped by day: who did what, with the
 * old and new value when a number changed. Filters by section and by type of
 * change over the events already loaded.
 */
export function HistoryTab({ clubId, sections, today = todayInDisplayZone() }: HistoryTabProps) {
  const t = useTranslations("people.clubDetail.history");
  const tOld = useTranslations("clubs.detail.history");
  const locale = useLocale();
  const formatCurrency = useFormatCurrency();
  const formatNumber = useFormatNumber();
  const translateRole = useRoleLabel();
  const [items, setItems] = useState<ClubHistoryItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failure, setFailure] = useState<ErrorStateFromError | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [sectionFilter, setSectionFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | HistoryType>("all");

  const loadPage = useCallback(
    async (cursor: string | null, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setFailure(null);
      try {
        const page = await getClubHistoryFromClient(clubId, { limit: PAGE_SIZE, cursor });
        setItems((current) => (append ? [...current, ...page.items] : page.items));
        setNextCursor(page.next_cursor);
        setLoadedAt(new Date());
      } catch (error) {
        setFailure(errorStateFromError(error));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [clubId],
  );

  useEffect(() => {
    void loadPage(null, false);
  }, [loadPage]);

  const visible = useMemo(
    () => filterHistoryItems(items, { section: sectionFilter, type: typeFilter }),
    [items, sectionFilter, typeFilter],
  );
  const days = useMemo(() => groupHistoryByDay(visible), [visible]);
  const sectionCounts = useMemo(() => historySectionCounts(items), [items]);
  const sectionById = useMemo(
    () => new Map(sections.map((section) => [String(section.sectionId), section])),
    [sections],
  );
  const filtering = sectionFilter !== "all" || typeFilter !== "all";

  const bcp47 = localeToBcp47(locale);
  const timeFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(bcp47, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: SACDIA_DISPLAY_TIMEZONE,
      }),
    [bcp47],
  );

  function dayLabel(day: string) {
    if (day === today) return t("today");
    if (day === shiftDay(today, -1)) return t("yesterday");
    const [year, month, date] = day.split("-").map(Number);
    const label = new Intl.DateTimeFormat(bcp47, {
      weekday: "long",
      day: "numeric",
      month: "long",
      ...(year !== Number(today.slice(0, 4)) ? { year: "numeric" as const } : {}),
      timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, date)));
    return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1);
  }

  function diffValue(value: string, field: "fee" | "souls") {
    const number = Number(value);
    if (!Number.isFinite(number)) return value;
    return field === "fee" ? formatCurrency(number) : formatNumber(number);
  }

  function eventText(item: ClubHistoryItem): ReactNode {
    const message = historyMessage(item);
    if (message) {
      const sentence = t.rich(`events.${message.key}`, {
        target: message.target ?? t("someone"),
        role: (message.role ? translateRole(message.role) : "") || t("aRole"),
        b: (chunks) => <b className="font-medium">{chunks}</b>,
      });
      const field = message.key === "feeChanged" ? "fee" : message.key === "soulsChanged" ? "souls" : null;
      return (
        <>
          {sentence}
          {field && message.from != null && message.to != null ? (
            <span className="ml-1.5 inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-md bg-muted px-1.5 align-[1px] text-xs">
              <s className="text-muted-foreground">{diffValue(message.from, field)}</s>
              <ArrowRight className="size-3 text-muted-foreground" aria-label={t("changedTo")} />
              <b className="font-semibold">{diffValue(message.to, field)}</b>
            </span>
          ) : null}
        </>
      );
    }
    return item.summary ?? `${item.action} · ${item.entity_type}`;
  }

  function sectionTag(item: ClubHistoryItem) {
    const key = historySectionKey(item);
    const section = sectionById.get(key);
    return (
      <span className="inline-flex h-6 max-w-full items-center gap-1.5 justify-self-start truncate rounded-full bg-muted px-2 text-muted-foreground text-xs md:justify-self-end">
        {section ? (
          <LogoMark src={sectionLogoSrc(section)} size={16} />
        ) : (
          <Building2 className="size-3.5" aria-hidden="true" />
        )}
        <span className="truncate">{section ? section.sectionName : t("chipClub")}</span>
      </span>
    );
  }

  // A first-page failure is an error, never an empty history.
  if (!loading && failure && items.length === 0) {
    return (
      <ErrorState
        kind={failure.kind}
        {...(failure.detail ? { detail: failure.detail } : {})}
        onRetry={() => void loadPage(null, false)}
        icon={History}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={tOld("filterSection")} className="flex flex-wrap gap-1.5">
          <FilterChip pressed={sectionFilter === "all"} onClick={() => setSectionFilter("all")}>
            {t("chipAll")} <ChipCount value={items.length} />
          </FilterChip>
          <FilterChip pressed={sectionFilter === "club"} onClick={() => setSectionFilter("club")}>
            {t("chipClub")} <ChipCount value={sectionCounts.get("club") ?? 0} />
          </FilterChip>
          {sections.map((section) => {
            const key = String(section.sectionId);
            return (
              <FilterChip key={key} pressed={sectionFilter === key} onClick={() => setSectionFilter(key)}>
                <LogoMark src={sectionLogoSrc(section)} size={16} />
                {section.sectionName} <ChipCount value={sectionCounts.get(key) ?? 0} />
              </FilterChip>
            );
          })}
        </div>
        <div className="w-full sm:w-[200px]">
          <Label htmlFor="club-history-type" className="sr-only">
            {t("filterType")}
          </Label>
          <Select value={typeFilter} onValueChange={(value) => setTypeFilter(value as "all" | HistoryType)}>
            <SelectTrigger id="club-history-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("allChanges")}</SelectItem>
              {TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {t(`types.${type}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {filtering && nextCursor ? (
        <p role="note" className="text-muted-foreground text-sm">
          {t("filteringLoaded")}
        </p>
      ) : null}

      {failure && items.length > 0 && loadedAt ? (
        <StaleDataNotice at={loadedAt} onRetry={() => void loadPage(nextCursor, true)} />
      ) : null}

      {loading ? (
        <div role="status" aria-busy="true" className="space-y-2 rounded-xl bg-card p-4 shadow-card">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          variant={filtering && items.length > 0 ? "no-results" : "default"}
          icon={History}
          title={filtering && items.length > 0 ? t("noResultsTitle") : tOld("emptyTitle")}
          description={
            filtering && items.length > 0 ? t("noResultsDescription") : tOld("emptyDescription")
          }
        />
      ) : (
        <ol className="divide-y overflow-hidden rounded-xl bg-card shadow-card">
          {days.map((group) => (
            <li key={group.day}>
              <h3 className="px-3.5 pt-3 pb-1 font-semibold text-muted-foreground text-xs leading-4">
                {dayLabel(group.day)}
              </h3>
              <ol className="pb-1.5">
                {group.items.map((item) => {
                  const actor = formatAuditActorName(item.actor);
                  return (
                    <li
                      key={historyEventKey(item)}
                      className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 px-3.5 py-1.5 text-sm md:min-h-11 md:grid-cols-[2.5rem_1.75rem_minmax(0,1fr)_minmax(0,10rem)]"
                    >
                      <time
                        dateTime={item.created_at}
                        className="order-3 col-start-2 text-muted-foreground text-xs tabular-nums md:order-none md:col-start-auto"
                      >
                        {timeFormat.format(new Date(item.created_at))}
                      </time>
                      <span className="row-span-3 self-start md:row-span-1 md:self-center">
                        <UserAvatar name={actor ?? t("system")} size={28} />
                      </span>
                      <p className="min-w-0 leading-5">
                        <b className="font-semibold">{actor ?? t("system")}</b> {eventText(item)}
                      </p>
                      <span className="order-4 col-start-2 min-w-0 md:order-none md:col-start-auto">
                        {sectionTag(item)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ol>
      )}

      {nextCursor && !loading ? (
        <div className="flex justify-center">
          <Button
            loading={loadingMore}
            variant="outline"
            size="sm"
            onClick={() => void loadPage(nextCursor, true)}
          >
            {tOld("loadMore")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
