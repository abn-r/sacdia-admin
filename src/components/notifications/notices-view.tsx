"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Info, Settings2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import type { errorStateFromError } from "@/lib/api/error-state";
import {
  getNotificationCategories,
  type NotificationCategoryField,
  type NotificationCategoryRow,
} from "@/lib/api/notifications";
import { updateNotificationCategoryAction } from "@/lib/notifications/actions";
import { categoriesFinding, categoryNavigationOrder, splitCategories } from "@/lib/notifications/categories";
import { formatDateTime } from "@/lib/notifications/display";
import { parseNoticeParam } from "@/lib/notifications/sends-view";
import { cn } from "@/lib/utils";
import { NoticeSheet } from "./notice-sheet";
import { NoticeToggleDialog, type NoticeToggle } from "./notice-toggle-dialog";
import { RowIcon, categoryIcon, useNumber } from "./notification-bits";
import { useCategoryName, useSourceText } from "./source-text";
import { useUrlParams } from "./use-url-params";

const ROW_GRID =
  "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 md:grid-cols-[auto_minmax(0,1fr)_6.5rem_11rem_10rem]";

/** «Avisos automáticos» (contract §5.3, mockup `v3.js:644-725`). */
export function NoticesView({
  categories,
  failure,
  canEdit,
  actorName,
}: {
  categories: NotificationCategoryRow[] | null;
  failure: ReturnType<typeof errorStateFromError> | null;
  canEdit: boolean;
  actorName: string;
}) {
  const t = useTranslations("notifications.notices");
  const tc = useTranslations("notifications.notices.confirm.done");
  const categoryName = useCategoryName();
  const { params, write } = useUrlParams();
  const [rows, setRows] = useState<NotificationCategoryRow[] | null>(categories);
  const [seen, setSeen] = useState(categories);
  if (categories !== seen) {
    setSeen(categories);
    setRows(categories);
  }
  const [toggle, setToggle] = useState<NoticeToggle | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);

  const openId = parseNoticeParam(params.get("notice"));
  const order = useMemo(() => categoryNavigationOrder(rows ?? []), [rows]);
  const select = useCallback(
    (id: string | null) => write({ notice: id }, id && !openId ? "push" : "replace"),
    [write, openId],
  );
  const navigation = useQueueNavigation(order, openId, select);

  const requestToggle = useCallback(
    (row: NotificationCategoryRow, field: NotificationCategoryField, value: boolean) => {
      if (!canEdit) return;
      setToggle({ category: row.id, name: categoryName(row.id), field, value });
    },
    [canEdit, categoryName],
  );

  async function confirmToggle(next: NoticeToggle) {
    const result = await updateNotificationCategoryAction({
      category: next.category,
      field: next.field,
      value: next.value,
    });
    if (!result.ok) throw new Error(result.error);
    setRows((current) =>
      current?.map((row) => (row.id === next.category ? { ...row, [next.field]: next.value } : row)) ?? current,
    );
    setToggle(null);
    setHistoryVersion((v) => v + 1);
    const kind =
      next.field === "mobileEnabled" ? (next.value ? "appOn" : "appOff") : next.value ? "defaultOn" : "defaultOff";
    toast.success(tc(kind, { category: next.name }));
    // Reach and «Último cambio» come from the server.
    getNotificationCategories()
      .then((fresh) => {
        if (fresh.length > 0) setRows(fresh);
      })
      .catch(() => undefined);
  }

  if (!rows) {
    return (
      <ErrorState
        kind={failure?.kind ?? "error"}
        detail={failure?.detail}
        variant="inline"
        title={t("errorTitle")}
        retry
      />
    );
  }

  if (rows.length === 0) {
    return <EmptyState icon={Settings2} title={t("emptyTitle")} description={t("emptyText")} />;
  }

  const finding = categoriesFinding(rows);
  const { live, legacy } = splitCategories(rows);
  const openRow = openId ? (rows.find((row) => row.id === openId) ?? null) : null;

  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted-foreground">
        <span>
          <b className="font-semibold text-foreground">{t("findingOn", { on: finding.on, live: finding.live })}</b>{" "}
          {t("findingOnText")}
        </span>
        {finding.legacy > 0 ? <span>· {t("findingLegacy", { count: finding.legacy })}</span> : null}
        <span>
          ·{" "}
          <Link
            href="/dashboard/notifications?origin=auto"
            className="text-primary underline-offset-4 hover:underline focus-visible:underline"
          >
            {t("seeSent")}
          </Link>
        </span>
      </p>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>{t("note")}</span>
      </p>

      <div className="rounded-xl bg-card shadow-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {t("listTitle")} <span className="font-normal text-muted-foreground tabular-nums">{rows.length}</span>
          </h2>
          <p aria-hidden className="hidden text-xs text-muted-foreground sm:block">
            {t("keysHint")}
          </p>
        </div>
        <div aria-hidden className={cn(ROW_GRID, "hidden border-b px-4 py-2 text-xs text-muted-foreground md:grid")}>
          <span className="w-8" />
          <span>{t("colCategory")}</span>
          <span className="text-right">{t("colReach")}</span>
          <span>{t("colLastChange")}</span>
          <span>{t("colApp")}</span>
        </div>
        <ul className="px-2 py-2">
          {live.map((row) => (
            <CategoryRow
              key={row.id}
              row={row}
              current={row.id === openId}
              canEdit={canEdit}
              onOpen={() => select(row.id)}
              onToggle={requestToggle}
            />
          ))}
        </ul>
        {legacy.length > 0 ? (
          <div className="border-t">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-3 pb-1">
              <h3 className="text-sm font-semibold text-foreground">
                {t("legacyGroup")} <span className="font-normal text-muted-foreground tabular-nums">{legacy.length}</span>
              </h3>
              <span className="text-xs text-muted-foreground">{t("legacyHint")}</span>
            </div>
            <ul className="px-2 pb-2">
              {legacy.map((row) => (
                <CategoryRow
                  key={row.id}
                  row={row}
                  current={row.id === openId}
                  canEdit={false}
                  onOpen={() => select(row.id)}
                  onToggle={requestToggle}
                />
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      {canEdit ? null : <p className="text-xs text-muted-foreground">{t("readOnly")}</p>}

      <NoticeSheet
        categoryId={openId}
        row={openRow}
        onClose={() => select(null)}
        navigation={navigation}
        canEdit={canEdit}
        onToggle={requestToggle}
        historyVersion={historyVersion}
      />
      <NoticeToggleDialog
        toggle={toggle}
        actorName={actorName}
        onCancel={() => setToggle(null)}
        onConfirm={confirmToggle}
      />
    </div>
  );
}

function CategoryRow({
  row,
  current,
  canEdit,
  onOpen,
  onToggle,
}: {
  row: NotificationCategoryRow;
  current: boolean;
  canEdit: boolean;
  onOpen: () => void;
  onToggle: (row: NotificationCategoryRow, field: NotificationCategoryField, value: boolean) => void;
}) {
  const t = useTranslations("notifications.notices");
  const locale = useLocale();
  const categoryName = useCategoryName();
  const sourceText = useSourceText();
  const { n } = useNumber();
  const name = categoryName(row.id);
  const labels = row.sources.map((source) => sourceText(source, source).label);
  const what = row.legacy
    ? t("legacyArrives", { category: categoryName(row.legacy_target) })
    : labels.length === 0
      ? t("reserved")
      : labels.length > 2
        ? t("moreSources", { list: labels.slice(0, 2).join(", "), count: labels.length - 2 })
        : labels.join(", ");

  return (
    <li className={cn(ROW_GRID, "relative rounded-lg px-2 py-2.5 hover:bg-muted/60", current && "bg-muted")}>
      <RowIcon icon={categoryIcon(row.id, row.legacy)} />
      <span className="min-w-0">
        <button
          type="button"
          aria-current={current}
          onClick={onOpen}
          className={cn(
            "block max-w-full truncate text-left text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50",
            row.legacy ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {name}
        </button>
        <span className="block truncate text-xs text-muted-foreground">{what}</span>
      </span>
      <span className="hidden text-right text-sm tabular-nums md:block">
        {row.legacy || !row.mobileEnabled ? <span className="text-muted-foreground">—</span> : n(row.reach)}
      </span>
      <span className="hidden min-w-0 flex-col md:flex">
        {row.legacy ? (
          <span className="text-muted-foreground">—</span>
        ) : row.last_change ? (
          <>
            <span className="truncate text-sm text-foreground">{row.last_change.by?.name ?? t("unknownActor")}</span>
            <span className="truncate text-xs text-muted-foreground">{formatDateTime(row.last_change.at, locale)}</span>
          </>
        ) : (
          <span className="text-sm text-muted-foreground">{t("noChanges")}</span>
        )}
      </span>
      <span className="relative z-10 flex items-center justify-end gap-2 md:justify-start">
        {row.legacy ? (
          <span className="text-xs text-muted-foreground">{t("legacyNoApp")}</span>
        ) : (
          <>
            <Switch
              checked={row.mobileEnabled}
              disabled={!canEdit}
              aria-label={t("switchLabel", { category: name })}
              onCheckedChange={(value) => onToggle(row, "mobileEnabled", value)}
            />
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {row.mobileEnabled ? t("appOn") : t("appOff")}
            </span>
          </>
        )}
      </span>
    </li>
  );
}
