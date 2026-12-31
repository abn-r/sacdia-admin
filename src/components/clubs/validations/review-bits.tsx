"use client";

import { Award, Clock } from "lucide-react";
import { useTranslations } from "next-intl";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { IdName } from "@/lib/api/evidence-review";
import { resolveClassLogoSrc } from "@/lib/classes/class-logo";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { useFormatDate } from "@/lib/format-locale";
import { cn } from "@/lib/utils";

import type { QueueRow } from "./queue-model";

const DAY_MS = 86_400_000;

/** Whole days since an ISO timestamp (never negative). */
export function daysSince(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  return Number.isNaN(time) ? null : Math.max(0, Math.floor((now - time) / DAY_MS));
}

/** Whole days left until an ISO deadline (never negative). */
export function daysLeft(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  return Number.isNaN(time) ? null : Math.max(0, Math.ceil((time - now) / DAY_MS));
}

/** «Hoy», «Ayer», «Hace 4 d» with the labels every queue shares. */
export function useAgoLabel() {
  const t = useTranslations("queues.kit.age");
  return (days: number | null) =>
    days === null ? "—" : days === 0 ? t("today") : days === 1 ? t("yesterday") : t("daysAgo", { count: days });
}

/**
 * Patch of a specialty (about 1.2:1) or insignia of a class (square). Keeps its
 * own proportions: `object-contain` in a box, never squashed or cropped.
 */
export function RowImage({ row, size = 32 }: { row: QueueRow; size?: number }) {
  const isClass =
    row.kind === "class" || (row.kind === "resolved" && row.item.kind === "class");
  if (isClass) {
    const code =
      row.kind === "class"
        ? row.item.class_asset_code
        : row.kind === "resolved"
          ? row.item.class_asset_code
          : null;
    const name =
      row.kind === "class"
        ? row.item.entity_name
        : row.kind === "resolved"
          ? row.item.class_name
          : null;
    return <Insignia src={resolveClassLogoSrc(code, name)} size={size} width={size} />;
  }
  const src =
    row.kind === "honor"
      ? row.item.honor_image
      : row.kind === "proposal"
        ? (row.item.honor?.honor_image ?? null)
        : row.kind === "resolved"
          ? row.item.honor_image
          : null;
  return <Insignia src={src} size={size} width={Math.round(size * 1.2)} />;
}

function Insignia({ src, size, width }: { src: string | null; size: number; width: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center"
      style={{ width, height: size }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- patch or insignia keeps its own proportions
        <img
          src={src}
          alt=""
          loading="lazy"
          className="object-contain"
          style={{ maxWidth: width, maxHeight: size, width: "auto", height: "auto" }}
        />
      ) : (
        <Award className="size-4 text-muted-foreground" aria-hidden="true" />
      )}
    </span>
  );
}

/** Logo of the member's club section, in its own column, with the section name as tooltip. */
export function SectionLogo({ clubType, size = 28 }: { clubType: IdName | null; size?: number }) {
  const src = clubType ? resolveClubTypeLogoSrc({ name: clubType.name }) : null;
  if (!clubType) return <span className="inline-block" style={{ width: size, height: size }} />;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex cursor-default items-center justify-center" style={{ height: size, minWidth: size }}>
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- official section logo, keeps its proportions
            <img
              src={src}
              alt=""
              className="object-contain"
              style={{ height: size, width: "auto", maxWidth: Math.round(size * 1.3) }}
            />
          ) : null}
          <span className={src ? "sr-only" : "text-xs text-muted-foreground"}>{clubType.name}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{clubType.name}</TooltipContent>
    </Tooltip>
  );
}

/** Instructor's name; an external one carries the «Externo» tag. */
export function InstructorName({
  instructor,
  className,
}: {
  instructor: { kind: string; display_name: string | null } | null | undefined;
  className?: string;
}) {
  const t = useTranslations("queues.classes.instructor");
  if (!instructor) return <span className={cn("text-muted-foreground", className)}>{t("none")}</span>;
  return (
    <span className={cn("whitespace-nowrap", className)}>
      {instructor.display_name || t("unnamed")}
      {instructor.kind === "EXTERNAL" ? (
        <span className="ml-1.5 rounded-sm bg-muted px-1.5 py-0.5 text-2xs font-medium text-muted-foreground">
          {t("external")}
        </span>
      ) : null}
    </span>
  );
}

/** Age and what it means, two lines: «hace 12 d / pasó el plazo», «hace 2 d / quedan 5 d», «hace 4 d / sin plazo». */
export function AgeCell({ row }: { row: Exclude<QueueRow, { kind: "resolved" }> }) {
  const t = useTranslations("queues.classes.age");
  const ago = useAgoLabel();
  const sentAt = row.kind === "proposal" ? row.item.created_at : row.item.submitted_at;
  const days = daysSince(sentAt);
  if (row.kind === "proposal") {
    return (
      <span className="flex flex-col leading-tight">
        <span className="whitespace-nowrap tabular-nums">{ago(days)}</span>
        <span className="text-[13px] text-muted-foreground">{t("noDeadline")}</span>
      </span>
    );
  }
  const left = daysLeft(row.item.due_at);
  return (
    <span className="flex flex-col leading-tight">
      <span
        data-late={row.item.is_late ? "true" : undefined}
        className={cn(
          "inline-flex items-center gap-1 whitespace-nowrap tabular-nums",
          row.item.is_late && "font-medium text-warning",
        )}
      >
        {row.item.is_late ? <Clock className="size-3 shrink-0" aria-hidden="true" /> : null}
        {ago(days)}
      </span>
      <span className={cn("text-[13px]", row.item.is_late ? "text-warning" : "text-muted-foreground")}>
        {row.item.is_late ? t("pastDue") : left === null ? "" : t("daysLeft", { count: left })}
      </span>
    </span>
  );
}

/** One-line age for the mobile list. */
export function AgeInline({ row }: { row: Exclude<QueueRow, { kind: "resolved" }> }) {
  const ago = useAgoLabel();
  const sentAt = row.kind === "proposal" ? row.item.created_at : row.item.submitted_at;
  const late = row.kind !== "proposal" && row.item.is_late;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap tabular-nums",
        late && "font-medium text-warning",
      )}
    >
      {late ? <Clock className="size-3 shrink-0" aria-hidden="true" /> : null}
      {ago(daysSince(sentAt))}
    </span>
  );
}

/** Member and club (and the local field, when the actor sees several). */
export function MemberCell({
  name,
  club,
  localField,
  showField,
}: {
  name: string;
  club: IdName | null;
  localField: IdName | null;
  showField: boolean;
}) {
  const detail = [club?.name, showField ? localField?.name : null].filter(Boolean).join(" · ");
  return (
    <span className="flex flex-col leading-tight">
      <span className="font-medium">{name}</span>
      {detail ? <span className="text-[13px] text-muted-foreground">{detail}</span> : null}
    </span>
  );
}

/** Short day and month in the active locale (the year only when it is not the current one). */
export function useShortDate() {
  const formatDate = useFormatDate();
  return (value: string | null | undefined) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    const sameYear = date.getFullYear() === new Date().getFullYear();
    return formatDate(date, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
  };
}
