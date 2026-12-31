"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  getNotificationCategoryImpact,
  type NotificationCategoryField,
  type NotificationCategoryImpact,
} from "@/lib/api/notifications";
import { useNumber } from "./notification-bits";

export type NoticeToggle = {
  category: string;
  name: string;
  field: NotificationCategoryField;
  value: boolean;
};

/**
 * Every switch of an automatic notice asks first (S4): it states how many
 * people the change reaches (`/impact`) and that the change is recorded.
 */
export function NoticeToggleDialog({
  toggle,
  actorName,
  onCancel,
  onConfirm,
}: {
  toggle: NoticeToggle | null;
  actorName: string;
  onCancel: () => void;
  /** Rejects with the message to show inside the dialog. */
  onConfirm: (toggle: NoticeToggle) => Promise<void>;
}) {
  const t = useTranslations("notifications.notices.confirm");
  const { n } = useNumber();
  const [impact, setImpact] = useState<NotificationCategoryImpact | null>(null);
  const [impactFailed, setImpactFailed] = useState(false);

  const category = toggle?.category ?? null;
  const field = toggle?.field ?? null;
  const value = toggle?.value ?? null;
  useEffect(() => {
    if (!category || !field || value === null) return;
    let cancelled = false;
    // Data fetching: state is set after the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImpact(null);
    setImpactFailed(false);
    getNotificationCategoryImpact(category, field, value)
      .then((next) => {
        if (!cancelled) setImpact(next);
      })
      .catch(() => {
        if (!cancelled) setImpactFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [category, field, value]);

  if (!toggle) return null;

  const name = toggle.name;
  const app = toggle.field === "mobileEnabled";
  const mode = app ? (toggle.value ? "appOn" : "appOff") : toggle.value ? "defaultOn" : "defaultOff";
  const count = impact ? Math.abs(impact.delta) : null;

  const consequence =
    count === null ? (
      <span>{impactFailed ? t("impactError") : t("impactLoading")}</span>
    ) : mode === "appOff" ? (
      <span>
        <b className="font-semibold text-foreground tabular-nums">{n(count)}</b> {t("appOffConsequence", { count, category: name.toLocaleLowerCase() })}
      </span>
    ) : mode === "appOn" ? (
      <span>
        <b className="font-semibold text-foreground tabular-nums">{n(count)}</b> {t("appOnConsequence", { count, category: name.toLocaleLowerCase() })}
      </span>
    ) : (
      <span>{t("defaultConsequence", { count })}</span>
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => (open ? undefined : onCancel())}
      title={t(`${mode}Title`, { category: name })}
      description={t(`${mode}Text`, { category: name.toLocaleLowerCase() })}
      tone={mode === "appOff" ? "destructive" : "default"}
      confirmLabel={t(`${mode}Confirm`)}
      summary={
        <>
          {consequence}
          <span className="mt-1 flex items-center gap-1.5 text-xs">
            <Clock aria-hidden className="size-3.5" />
            {t("audit", { name: actorName })}
          </span>
        </>
      }
      onConfirm={() => onConfirm(toggle)}
    />
  );
}
