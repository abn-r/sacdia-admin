"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { History, Key, Shield, UserRound, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/users/user-avatar";
import {
  getAdminUserHistoryFromClient,
  type AdminUserHistoryItem,
} from "@/lib/api/admin-users";
import { formatAuditActorName } from "@/lib/api/audit-logs";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import { useRoleLabel } from "@/lib/auth/role-labels";
import {
  SACDIA_DISPLAY_TIMEZONE,
  localeToBcp47,
  todayInDisplayZone,
} from "@/lib/format-locale";
import {
  groupUserHistoryByDay,
  userHistoryGroup,
  userHistoryMessage,
  type UserHistoryGroup,
} from "@/lib/users/history";

interface UserHistoryTabProps {
  userId: string;
  /** Override for tests; defaults to today in the display zone. */
  today?: string;
}

const PAGE_SIZE = 25;

const GROUP_ICON: Record<UserHistoryGroup, typeof History> = {
  account: UserRound,
  security: Key,
  roles: Shield,
  family: Users,
  other: History,
};

function shiftDay(day: string, delta: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, date! + delta)).toISOString().slice(0, 10);
}

/**
 * Events about the person (account, approval, sessions, MFA, password, global
 * roles, family), newest first and grouped by day. Same skeleton as the club
 * history; «Ver más» follows `next_cursor`. Unknown event codes get a generic
 * label so a newer backend never breaks the list.
 */
export function UserHistoryTab({ userId, today = todayInDisplayZone() }: UserHistoryTabProps) {
  const t = useTranslations("people.userDetail.history");
  const locale = useLocale();
  const translateRole = useRoleLabel();
  const [items, setItems] = useState<AdminUserHistoryItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failure, setFailure] = useState<ErrorStateFromError | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);

  const loadPage = useCallback(
    async (cursor: string | null, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setFailure(null);
      try {
        const page = await getAdminUserHistoryFromClient(userId, { limit: PAGE_SIZE, cursor });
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
    [userId],
  );

  useEffect(() => {
    void loadPage(null, false);
  }, [loadPage]);

  const days = useMemo(() => groupUserHistoryByDay(items), [items]);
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
    }).format(new Date(Date.UTC(year!, month! - 1, date!)));
    return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1);
  }

  function fieldLabel(name: string) {
    const key = `fields.${name}` as Parameters<typeof t>[0];
    return t.has(key) ? t(key) : name;
  }

  function eventText(item: AdminUserHistoryItem): ReactNode {
    const message = userHistoryMessage(item);
    if (message.key === "generic") return t("events.generic");
    const fields = [...message.fields.map(fieldLabel), ...message.unknownFields].join(", ");
    return t.rich(`events.${message.key}`, {
      role: message.roleName ? translateRole(message.roleName) || message.roleName : t("aRole"),
      count: message.count ?? 0,
      fields,
      b: (chunks) => <b className="font-medium">{chunks}</b>,
    });
  }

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
      {failure && items.length > 0 && loadedAt ? (
        <StaleDataNotice at={loadedAt} onRetry={() => void loadPage(nextCursor, true)} />
      ) : null}

      {loading ? (
        <div role="status" aria-busy="true" className="space-y-2 rounded-xl bg-card p-4 shadow-card">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-6 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={History} title={t("emptyTitle")} description={t("emptyDescription")} />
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
                  const Icon = GROUP_ICON[userHistoryGroup(item.kind)];
                  return (
                    <li
                      key={item.audit_log_id}
                      className="grid grid-cols-[1.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 px-3.5 py-1.5 text-sm md:min-h-11 md:grid-cols-[2.5rem_1.75rem_1.25rem_minmax(0,1fr)]"
                    >
                      <time
                        dateTime={item.created_at}
                        className="order-3 col-start-2 text-muted-foreground text-xs tabular-nums md:order-none md:col-start-auto"
                      >
                        {timeFormat.format(new Date(item.created_at))}
                      </time>
                      <span className="row-span-2 self-start md:row-span-1 md:self-center">
                        <UserAvatar name={actor ?? t("system")} size={28} />
                      </span>
                      <Icon
                        aria-hidden="true"
                        className="hidden size-4 text-muted-foreground md:block"
                      />
                      <p className="min-w-0 leading-5">
                        <b className="font-semibold">{actor ?? t("system")}</b> {eventText(item)}
                      </p>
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
            {t("loadMore")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
