"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Segmented } from "@/components/shared/segmented";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  getNotificationSendRecipients,
  type NotificationReadFilter,
  type NotificationRecipientsResponse,
} from "@/lib/api/notifications";
import { formatDateTime, initialsOf } from "@/lib/notifications/display";
import { SEARCH_MAX } from "@/lib/notifications/sends-view";
import { useNumber } from "./notification-bits";

const PAGE_SIZE = 10;
const DEBOUNCE_MS = 300;

/** «Destinatarios» of a manual send: searchable, Todas / Leídas / Sin leer, 10 per page. */
export function SendRecipients({ logId, queued }: { logId: number; queued: boolean }) {
  const t = useTranslations("notifications.recipients");
  const locale = useLocale();
  const { n } = useNumber();
  const searchId = useId();
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  const [read, setRead] = useState<NotificationReadFilter>("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<NotificationRecipientsResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const request = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQ(input.trim().slice(0, SEARCH_MAX));
      setPage(1);
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [input]);

  useEffect(() => {
    const id = ++request.current;
    // Data fetching: state is set after the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    getNotificationSendRecipients(logId, { read, q, page, limit: PAGE_SIZE })
      .then((next) => {
        if (id !== request.current) return;
        setData(next);
        setFailed(false);
      })
      .catch(() => {
        if (id === request.current) setFailed(true);
      })
      .finally(() => {
        if (id === request.current) setLoading(false);
      });
  }, [logId, read, q, page]);

  const counts = data?.counts;
  const total = data?.meta.total ?? 0;
  const pages = Math.max(1, data?.meta.totalPages ?? 1);
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);

  return (
    <section className="space-y-2" aria-labelledby={`${searchId}-title`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 id={`${searchId}-title`} className="text-sm font-semibold text-foreground">
          {t("title")}
        </h3>
        {counts ? <span className="text-xs text-muted-foreground">{t("count", { count: counts.all })}</span> : null}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <InputGroup className="sm:flex-1">
          <InputGroupAddon>
            <Search className="size-4" aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            id={searchId}
            type="search"
            aria-label={t("search")}
            placeholder={t("searchPlaceholder")}
            maxLength={SEARCH_MAX}
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
        </InputGroup>
        {queued ? null : (
          <Segmented<NotificationReadFilter>
            label={t("filter")}
            size="sm"
            value={read}
            onChange={(value) => {
              setRead(value);
              setPage(1);
            }}
            options={[
              { value: "all", label: counts ? `${t("all")} ${n(counts.all)}` : t("all") },
              { value: "read", label: counts ? `${t("read")} ${n(counts.read)}` : t("read") },
              { value: "unread", label: counts ? `${t("unread")} ${n(counts.unread)}` : t("unread") },
            ]}
          />
        )}
      </div>

      <div aria-live="polite" aria-busy={loading} className={loading && data ? "opacity-60" : undefined}>
        {failed && !data ? (
          <p role="alert" className="rounded-xl bg-card px-4 py-3 text-sm text-muted-foreground shadow-card">
            {t("error")}
          </p>
        ) : !data ? (
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
        ) : data.items.length === 0 ? (
          <div className="space-y-1 rounded-xl bg-card px-4 py-4 text-sm shadow-card">
            <p className="font-medium text-foreground">{t("emptyTitle")}</p>
            <p className="text-muted-foreground">{t("emptyText")}</p>
            {q || read !== "all" ? (
              <Button
                type="button"
                variant="link"
                className="h-auto px-0"
                onClick={() => {
                  setInput("");
                  setQ("");
                  setRead("all");
                  setPage(1);
                }}
              >
                {t("clear")}
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="rounded-xl bg-card shadow-card">
            <ul className="divide-y">
              {data.items.map((person) => (
                <li key={person.user_id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span
                    aria-hidden
                    className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-2xs font-semibold text-muted-foreground"
                  >
                    {initialsOf(person.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{person.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {person.club_name ?? t("noClub")}
                    </span>
                  </span>
                  {queued ? (
                    <span className="text-xs text-muted-foreground">{t("queued")}</span>
                  ) : person.read_at ? (
                    <StatusBadge
                      intent="success"
                      icon={Check}
                      size="sm"
                      label={t("readAt", { time: formatDateTime(person.read_at, locale) })}
                    />
                  ) : (
                    <StatusBadge intent="neutral" icon={null} size="sm" label={t("notRead")} />
                  )}
                </li>
              ))}
            </ul>
            {pages > 1 ? (
              <div className="flex items-center justify-between gap-3 border-t px-4 py-2 text-xs text-muted-foreground tabular-nums">
                <span>{t("range", { from: n(from), to: n(to), total: n(total) })}</span>
                <span className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("prev")}
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft aria-hidden />
                  </Button>
                  <span>{t("page", { page: n(page), pages: n(pages) })}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("next")}
                    disabled={page >= pages || loading}
                    onClick={() => setPage((p) => Math.min(pages, p + 1))}
                  >
                    <ChevronRight aria-hidden />
                  </Button>
                </span>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
