"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Copy, Lock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { InlineNotice } from "@/components/shared/inline-notice";
import { QueueSheetNav } from "@/components/review-queues/queue-sheet-nav";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { ApiError } from "@/lib/api/client";
import { getNotificationSend, type NotificationSendDetail } from "@/lib/api/notifications";
import {
  appBadgeFor,
  formatDateTime,
  formatTime,
  isOthersRow,
  isUnattributed,
  shouldHideTerritoryReads,
} from "@/lib/notifications/display";
import { cn } from "@/lib/utils";
import { AppPreview } from "./app-preview";
import { useDestText } from "./dest-text";
import {
  CardList,
  Facts,
  KeyRows,
  ReadMeter,
  RowIcon,
  SheetSection,
  SheetSkeleton,
  destIcon,
  useNumber,
} from "./notification-bits";
import { SendRecipients } from "./send-recipients";

const FULL_MESSAGE_AFTER = 120;
export const SHEET_CLASS =
  "flex h-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[520px]";

type Load =
  | { state: "loading" }
  | { state: "ready"; detail: NotificationSendDetail }
  | { state: "missing" }
  | { state: "error" };

/** Sheet of one manual send (contract §3.3 `GET /sends/:logId`, mockup `v3.js:276-323`). */
export function SendSheet({
  logId,
  onClose,
  navigation,
  canDuplicate,
}: {
  logId: number | null;
  onClose: () => void;
  navigation: QueueNavigation;
  /** The viewer holds a send capability. */
  canDuplicate: boolean;
}) {
  const t = useTranslations("notifications.send");
  const tc = useTranslations("notifications.common");
  const locale = useLocale();
  const destText = useDestText();
  const { n, pct } = useNumber();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const request = useRef(0);

  useEffect(() => {
    if (logId === null) return;
    const id = ++request.current;
    // Data fetching: state is set after the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoad({ state: "loading" });
    getNotificationSend(logId)
      .then((detail) => {
        if (id === request.current) setLoad({ state: "ready", detail });
      })
      .catch((error: unknown) => {
        if (id !== request.current) return;
        setLoad(error instanceof ApiError && (error.status === 404 || error.status === 403) ? { state: "missing" } : { state: "error" });
      });
  }, [logId, reloadKey]);

  const detail = load.state === "ready" ? load.detail : null;
  const text = detail ? destText(detail.dest) : null;
  const queued = detail ? detail.facts.queued > 0 : false;

  let body: ReactNode;
  if (load.state === "loading") body = <SheetSkeleton />;
  else if (load.state === "missing") body = <Gone />;
  else if (load.state === "error" || !detail || !text)
    body = (
      <div className="px-6 py-5">
        <InlineNotice
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
              {tc("retry")}
            </Button>
          }
        >
          {t("error")}
        </InlineNotice>
      </div>
    );
  else {
    const { facts, dest } = detail;
    const territoryRows = detail.reads_by_territory;
    const showTerritory = dest.kind !== "user" && !shouldHideTerritoryReads(territoryRows, facts.people);
    body = (
      <div className="space-y-6 px-6 py-5">
        <Facts
          items={
            queued
              ? [
                  { key: "people", label: t("facts.people"), value: n(facts.people) },
                  { key: "app", label: t("facts.withApp"), value: n(facts.with_app) },
                  { key: "inbox", label: t("facts.inboxOnly"), value: n(facts.inbox_only) },
                  { key: "status", label: t("facts.status"), value: t("facts.queued"), sub: t("facts.queuedSub") },
                ]
              : [
                  { key: "people", label: t("facts.people"), value: n(facts.people) },
                  {
                    key: "read",
                    label: t("facts.read"),
                    value: pct(facts.read, facts.people),
                    sub: t("facts.readSub", { count: facts.read }),
                  },
                  { key: "unread", label: t("facts.unread"), value: n(facts.unread) },
                  {
                    key: "app",
                    label: t("facts.withApp"),
                    value: n(facts.with_app),
                    sub: t("facts.inboxOnlySub", { count: n(facts.inbox_only) }),
                  },
                ]
          }
        />
        {queued ? <InlineNotice tone="info">{t("queuedNote")}</InlineNotice> : null}

        <SheetSection title={t("message")}>
          <AppPreview
            badge={appBadgeFor({ source: detail.source, dest })}
            title={detail.title}
            body={detail.body}
            time={formatTime(detail.created_at, locale)}
          />
          {detail.body.length > FULL_MESSAGE_AFTER ? (
            <div className="rounded-xl bg-card px-4 py-3 text-sm shadow-card">
              <p className="text-xs text-muted-foreground">{t("fullMessage")}</p>
              <p className="mt-1 whitespace-pre-line text-foreground">{detail.body}</p>
            </div>
          ) : null}
        </SheetSection>

        <SheetSection title={t("who")}>
          <KeyRows
            rows={[
              { key: "to", label: t("rows.to"), value: text.kind },
              { key: "whom", label: t("rows.whom"), value: text.title },
              ...(dest.kind === "user"
                ? []
                : [
                    {
                      key: "territory",
                      label: t("rows.territory"),
                      value: (
                        <span className="flex flex-col items-end">
                          <span>{text.place}</span>
                          {dest.context ? (
                            <span className="text-xs font-normal text-muted-foreground">{dest.context}</span>
                          ) : null}
                        </span>
                      ),
                    },
                  ]),
              ...(dest.club_type ? [{ key: "section", label: t("rows.section"), value: dest.club_type.name }] : []),
              { key: "by", label: t("rows.sentBy"), value: detail.sent_by?.name ?? t("unknownSender") },
            ]}
          />
        </SheetSection>

        {showTerritory ? (
          <SheetSection title={t("byTerritory")} meta={t("byTerritoryMeta")}>
            <CardList
              items={territoryRows.map((row, index) => ({
                key: `${row.level}-${row.id ?? index}`,
                title: isUnattributed(row) ? t("unattributed") : isOthersRow(row) ? t("others") : row.name,
                sub: tc("people", { count: row.people }),
                side: queued ? (
                  <span className="text-xs text-muted-foreground">{tc("queued")}</span>
                ) : (
                  <ReadMeter
                    read={row.read}
                    total={row.people}
                    label={t("readsLabel", { read: n(row.read), total: n(row.people) })}
                  />
                ),
              }))}
            />
          </SheetSection>
        ) : null}

        <SendRecipients key={detail.log_id} logId={detail.log_id} queued={queued} />
      </div>
    );
  }

  return (
    <Sheet open={logId !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent className={SHEET_CLASS}>
        <QueueSheetNav navigation={navigation} />
        <SheetHeader className="flex-row items-start gap-3 border-b px-6 py-5 pr-40">
          {detail ? <RowIcon icon={destIcon(detail.dest.kind)} size="lg" /> : null}
          <div className="min-w-0 space-y-1">
            <SheetTitle className="text-lg font-semibold tracking-tight">
              {detail?.title ?? t("loadingTitle")}
            </SheetTitle>
            <SheetDescription>
              {detail ? t("subtitle", { date: formatDateTime(detail.created_at, locale) }) : t("loadingTitle")}
            </SheetDescription>
          </div>
        </SheetHeader>
        <div className={cn("min-h-0 flex-1 overflow-y-auto")}>{body}</div>
        {detail && canDuplicate && detail.can_duplicate ? (
          <SheetFooter className="flex-row justify-end border-t px-6 py-4">
            <Button asChild variant="outline">
              <Link href={`/dashboard/notifications/new?from=${detail.log_id}`}>
                <Copy aria-hidden />
                {t("duplicate")}
              </Link>
            </Button>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

export function Gone() {
  const tc = useTranslations("notifications.common");
  return (
    <div className="space-y-1 px-6 py-8 text-center">
      <Lock aria-hidden className="mx-auto mb-2 size-6 text-muted-foreground" />
      <p className="font-semibold text-foreground">{tc("notFoundTitle")}</p>
      <p className="text-sm text-muted-foreground">{tc("notFoundText")}</p>
    </div>
  );
}
