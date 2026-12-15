"use client";

import {
  Award,
  Bell,
  Building2,
  Calendar,
  ClipboardCheck,
  Clock,
  Crown,
  Globe,
  ShieldAlert,
  User,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { AppBadge } from "@/lib/notifications/display";
import { cn } from "@/lib/utils";

const BADGE_ICON: Record<AppBadge, LucideIcon> = {
  personal: User,
  announcement: Globe,
  club: Building2,
  field: Crown,
  agenda: Calendar,
  achievement: Award,
  review: ClipboardCheck,
  date: Clock,
  system: ShieldAlert,
};

/**
 * The notification as the app's inbox shows it (`notification_card.dart`):
 * badge, title, two lines of body, time and the unread dot.
 */
export function AppPreview({
  badge,
  title,
  body,
  time,
  day,
  note,
  clampBody = true,
}: {
  badge: AppBadge;
  title: string;
  body: string;
  /** «09:10», «Ahora». */
  time: string;
  /** Right of the inbox header: «Hoy», «11 dic». */
  day?: string;
  note?: string;
  clampBody?: boolean;
}) {
  const t = useTranslations("notifications.preview");
  const Icon = BADGE_ICON[badge] ?? Bell;
  const badgeLabel = t(`badge.${badge}`);
  const shownTitle = title.trim();
  const shownBody = body.trim();

  return (
    <div className="space-y-2 rounded-2xl bg-muted/60 p-3">
      <div className="flex items-center justify-between px-1 text-xs">
        <span className="font-semibold text-foreground">{t("inbox")}</span>
        {day ? <span className="text-muted-foreground">{day}</span> : null}
      </div>
      <div
        role="img"
        aria-label={t("label", { badge: badgeLabel, title: shownTitle, body: shownBody })}
        className="flex gap-3 rounded-xl bg-card p-3 shadow-card"
      >
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="size-4.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-primary">{badgeLabel}</span>
            <span className="flex items-center gap-1.5 text-muted-foreground tabular-nums">
              {time}
              <span className="size-2 rounded-full bg-primary" />
            </span>
          </span>
          <span className={cn("mt-0.5 block font-semibold text-foreground", !shownTitle && "font-normal text-muted-foreground")}>
            {shownTitle || t("titlePlaceholder")}
          </span>
          <span
            className={cn(
              "mt-0.5 block text-sm whitespace-pre-line text-muted-foreground",
              clampBody && "line-clamp-2",
            )}
          >
            {shownBody || t("bodyPlaceholder")}
          </span>
        </span>
      </div>
      {note ? <p className="px-1 text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}
