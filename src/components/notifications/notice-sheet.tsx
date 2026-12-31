"use client";

import { useEffect, useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Switch } from "@/components/ui/switch";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { InlineNotice } from "@/components/shared/inline-notice";
import { QueueSheetNav } from "@/components/review-queues/queue-sheet-nav";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";
import {
  getNotificationCategoryHistory,
  type NotificationCategoryChange,
  type NotificationCategoryField,
  type NotificationCategoryRow,
} from "@/lib/api/notifications";
import { categoryChangeKinds } from "@/lib/notifications/categories";
import { formatDateTime } from "@/lib/notifications/display";
import { CardList, Facts, RowIcon, SheetSection, categoryIcon, useNumber } from "./notification-bits";
import { Gone, SHEET_CLASS } from "./send-sheet";
import { useCategoryDescription, useCategoryName, useSourceText } from "./source-text";

/** Sheet of one category of automatic notices (mockup `v3.js:701-725`). */
export function NoticeSheet({
  categoryId,
  row,
  onClose,
  navigation,
  canEdit,
  onToggle,
  historyVersion,
}: {
  categoryId: string | null;
  row: NotificationCategoryRow | null;
  onClose: () => void;
  navigation: QueueNavigation;
  canEdit: boolean;
  onToggle: (row: NotificationCategoryRow, field: NotificationCategoryField, value: boolean) => void;
  /** Bumped after a change so the history reloads. */
  historyVersion: number;
}) {
  const t = useTranslations("notifications.notices.sheet");
  const locale = useLocale();
  const categoryName = useCategoryName();
  const categoryDescription = useCategoryDescription();
  const sourceText = useSourceText();
  const { n, pct } = useNumber();
  const [history, setHistory] = useState<NotificationCategoryChange[] | null>(null);
  const [historyFailed, setHistoryFailed] = useState(false);
  const switchId = useId();

  useEffect(() => {
    if (!categoryId) return;
    let cancelled = false;
    // Data fetching: state is set after the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistory(null);
    setHistoryFailed(false);
    getNotificationCategoryHistory(categoryId)
      .then((next) => {
        if (!cancelled) setHistory(next);
      })
      .catch(() => {
        if (!cancelled) setHistoryFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [categoryId, historyVersion]);

  const name = row ? categoryName(row.id) : "";
  const sources = row
    ? row.sources.map((source) => {
        const words = sourceText(source, source);
        return { key: source, title: words.label, sub: words.when ?? undefined, side: words.to ? <span className="text-xs text-muted-foreground">{words.to}</span> : undefined };
      })
    : [];

  const historyItems = (history ?? []).flatMap((change, index) =>
    categoryChangeKinds(change).map((kind) => ({
      key: `${change.at}-${index}-${kind}`,
      title: t(`change.${kind}`),
      sub: t("changeBy", {
        name: change.by?.name ?? t("unknownActor"),
        date: formatDateTime(change.at, locale),
      }),
      side:
        change.affected_people !== null && change.affected_people !== undefined ? (
          <span className="text-xs text-muted-foreground tabular-nums">{t("affected", { count: change.affected_people })}</span>
        ) : undefined,
    })),
  );

  const historySection = (
    <SheetSection
      title={t("history")}
      meta={history && historyItems.length > 0 ? t("historyMeta", { count: historyItems.length }) : undefined}
    >
      {historyFailed ? (
        <InlineNotice>{t("historyError")}</InlineNotice>
      ) : history === null ? (
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
      ) : (
        <CardList items={historyItems} empty={t("historyEmpty")} />
      )}
    </SheetSection>
  );

  const switchRow = (field: NotificationCategoryField, title: string, text: string) => {
    if (!row) return null;
    const id = `${switchId}-${field}`;
    return (
      <li className="flex items-center justify-between gap-4 px-4 py-3">
        <span className="min-w-0">
          <label htmlFor={id} className="block text-sm font-medium text-foreground">
            {title}
          </label>
          <span className="block text-xs text-muted-foreground">{text}</span>
        </span>
        <Switch
          id={id}
          checked={row[field]}
          disabled={!canEdit}
          onCheckedChange={(value) => onToggle(row, field, value)}
        />
      </li>
    );
  };

  return (
    <Sheet open={categoryId !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent className={SHEET_CLASS}>
        <QueueSheetNav navigation={navigation} />
        <SheetHeader className="flex-row items-start gap-3 border-b px-6 py-5 pr-40">
          {row ? <RowIcon icon={categoryIcon(row.id, row.legacy)} size="lg" /> : null}
          <div className="min-w-0 space-y-1">
            <SheetTitle className="text-lg font-semibold tracking-tight">{name || t("missingTitle")}</SheetTitle>
            <SheetDescription>{row ? (categoryDescription(row.id) ?? "") : ""}</SheetDescription>
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {!row ? (
            <Gone />
          ) : row.legacy ? (
            <div className="space-y-6 px-6 py-5">
              <InlineNotice tone="info">
                <span className="font-medium">{t("legacyTitle")}</span>{" "}
                {t("legacyText", { category: categoryName(row.legacy_target) })}
              </InlineNotice>
              <SheetSection
                title={t("legacySources")}
                meta={row.legacy_target ? t("legacyNow", { category: categoryName(row.legacy_target) }) : undefined}
              >
                <CardList items={sources} empty={t("sourcesEmpty")} />
              </SheetSection>
              {historySection}
            </div>
          ) : (
            <div className="space-y-6 px-6 py-5">
              <Facts
                items={[
                  {
                    key: "reach",
                    label: t("facts.reach"),
                    value: row.mobileEnabled ? n(row.reach) : n(0),
                    sub: row.mobileEnabled ? t("facts.reachSub") : t("facts.reachOff"),
                  },
                  {
                    key: "sent",
                    label: t("facts.sent30"),
                    value: n(row.sent_30d.people),
                    sub: t("facts.sent30Sub"),
                  },
                  { key: "read", label: t("facts.read"), value: pct(row.sent_30d.read, row.sent_30d.people) },
                ]}
              />
              <SheetSection title={t("switches")} meta={t("switchesMeta")}>
                <ul className="divide-y rounded-xl bg-card shadow-card">
                  {switchRow("mobileEnabled", t("app"), row.mobileEnabled ? t("appOnText") : t("appOffText"))}
                  {switchRow(
                    "defaultEnabled",
                    t("default"),
                    row.defaultEnabled ? t("defaultOnText") : t("defaultOffText"),
                  )}
                </ul>
                {canEdit ? null : <p className="text-xs text-muted-foreground">{t("readOnly")}</p>}
              </SheetSection>
              <SheetSection
                title={t("sources")}
                meta={sources.length > 0 ? t("sourcesMeta", { count: sources.length }) : undefined}
              >
                <CardList items={sources} empty={t("sourcesEmpty")} />
              </SheetSection>
              {historySection}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

