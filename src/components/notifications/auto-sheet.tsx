"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Settings2 } from "lucide-react";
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
import { getNotificationAutoGroup, type NotificationAutoGroup } from "@/lib/api/notifications";
import { appBadgeFor, formatDay, isOthersRow, isUnattributed } from "@/lib/notifications/display";
import type { AutoKey } from "@/lib/notifications/sends-view";
import { AppPreview } from "./app-preview";
import {
  CardList,
  Facts,
  KeyRows,
  RowIcon,
  SheetSection,
  SheetSkeleton,
  categoryIcon,
  useNumber,
} from "./notification-bits";
import { Gone, SHEET_CLASS } from "./send-sheet";
import { useCategoryName, useSourceText } from "./source-text";

type Load =
  | { state: "loading" }
  | { state: "ready"; group: NotificationAutoGroup }
  | { state: "missing" }
  | { state: "error" };

/** Automatic notices of one day and source (contract §3.3 `GET /auto/:day/:source`, mockup `v3.js:394-419`). */
export function AutoSheet({
  autoKey,
  onClose,
  navigation,
  place,
  isSystem,
  canConfigure,
}: {
  autoKey: AutoKey | null;
  onClose: () => void;
  navigation: QueueNavigation;
  /** Viewer's territory name. */
  place: string;
  isSystem: boolean;
  /** «Configurar este aviso» needs the Avisos automáticos tab. */
  canConfigure: boolean;
}) {
  const t = useTranslations("notifications.auto");
  const tc = useTranslations("notifications.common");
  const locale = useLocale();
  const sourceText = useSourceText();
  const categoryName = useCategoryName();
  const { n, pct } = useNumber();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const request = useRef(0);
  const day = autoKey?.day ?? null;
  const source = autoKey?.source ?? null;

  useEffect(() => {
    if (!day || !source) return;
    const id = ++request.current;
    // Data fetching: state is set after the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoad({ state: "loading" });
    getNotificationAutoGroup(day, source)
      .then((group) => {
        if (id === request.current) setLoad({ state: "ready", group });
      })
      .catch((error: unknown) => {
        if (id !== request.current) return;
        setLoad(error instanceof ApiError && (error.status === 404 || error.status === 403) ? { state: "missing" } : { state: "error" });
      });
  }, [day, source, reloadKey]);

  const group = load.state === "ready" ? load.group : null;
  const words = group ? sourceText(group.source, group.title_sample) : null;

  let body: ReactNode;
  if (load.state === "loading") body = <SheetSkeleton />;
  else if (load.state === "missing") body = <Gone />;
  else if (!group || !words)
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
    const { facts } = group;
    body = (
      <div className="space-y-6 px-6 py-5">
        <Facts
          items={[
            {
              key: "people",
              label: t("facts.people"),
              value: n(facts.people),
              sub: isSystem ? t("facts.peopleSystem") : t("facts.peopleIn", { place }),
            },
            {
              key: "read",
              label: t("facts.read"),
              value: pct(facts.read, facts.people),
              sub: tc("people", { count: facts.read }),
            },
            { key: "unread", label: t("facts.unread"), value: n(facts.unread) },
          ]}
        />

        <SheetSection title={t("what")}>
          <KeyRows
            rows={[
              { key: "notice", label: t("rows.notice"), value: words.label },
              ...(words.when ? [{ key: "when", label: t("rows.when"), value: words.when }] : []),
              ...(words.to ? [{ key: "whom", label: t("rows.whom"), value: words.to }] : []),
              ...(group.category
                ? [
                    {
                      key: "category",
                      label: t("rows.category"),
                      value: canConfigure ? (
                        <Link
                          className="text-primary underline-offset-4 hover:underline focus-visible:underline"
                          href={`/dashboard/notifications?tab=notices&notice=${encodeURIComponent(group.category)}`}
                        >
                          {categoryName(group.category)}
                        </Link>
                      ) : (
                        categoryName(group.category)
                      ),
                    },
                  ]
                : []),
              ...(group.mandatory ? [{ key: "mandatory", label: t("rows.mandatory"), value: t("mandatoryYes") }] : []),
            ]}
          />
        </SheetSection>

        <SheetSection title={t("preview")}>
          <AppPreview
            badge={appBadgeFor({ source: group.source })}
            title={group.title_sample}
            body={group.body_sample}
            time={formatDay(group.day, locale)}
          />
        </SheetSection>

        <SheetSection title={t("byTerritory")}>
          <CardList
            empty={t("byTerritoryEmpty")}
            items={group.by_child_territory.map((row, index) => ({
              key: `${row.level}-${row.id ?? index}`,
              title: isUnattributed(row) ? t("unattributed") : isOthersRow(row) ? t("others") : row.name,
              sub: t("readOf", { read: n(row.read), total: n(row.people) }),
              side: <span className="text-sm text-muted-foreground tabular-nums">{n(row.people)}</span>,
            }))}
          />
        </SheetSection>

        <InlineNotice tone="info">{t("note")}</InlineNotice>
      </div>
    );
  }

  return (
    <Sheet open={autoKey !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent className={SHEET_CLASS}>
        <QueueSheetNav navigation={navigation} />
        <SheetHeader className="flex-row items-start gap-3 border-b px-6 py-5 pr-40">
          <RowIcon icon={categoryIcon(group?.category)} size="lg" />
          <div className="min-w-0 space-y-1">
            <SheetTitle className="text-lg font-semibold tracking-tight">
              {words?.label ?? t("loadingTitle")}
            </SheetTitle>
            <SheetDescription>
              {autoKey ? t("subtitle", { date: formatDay(autoKey.day, locale) }) : null}
            </SheetDescription>
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
        {group?.category && canConfigure ? (
          <SheetFooter className="flex-row justify-end border-t px-6 py-4">
            <Button asChild variant="outline">
              <Link href={`/dashboard/notifications?tab=notices&notice=${encodeURIComponent(group.category)}`}>
                <Settings2 aria-hidden />
                {t("configure")}
              </Link>
            </Button>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
