"use client";

import type { ReactNode } from "react";
import { FileText, Image, Lock, Play, Radio, ScrollText, type LucideIcon } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { ResourceItem, ResourceType } from "@/lib/api/resources";
import { formatNumber } from "@/lib/format-locale";
import { resourceMeta, type ReadOnlyReason } from "@/lib/resources/resource-display";
import { cn } from "@/lib/utils";

/*
 * Small pieces the Recursos list and sheets share. Colors come from tokens
 * only; the type tile is a muted mark that names the resource type (DS §0).
 */

const TYPE_ICON: Record<ResourceType, LucideIcon> = {
  document: FileText,
  audio: Radio,
  image: Image,
  video_link: Play,
  text: ScrollText,
};

/** The icon of a resource type; a component so it is not created during render. */
export function TypeIcon({ type, className }: { type: ResourceType; className?: string }) {
  const Icon = TYPE_ICON[type] ?? FileText;
  return <Icon aria-hidden className={className} />;
}

export function TypeTile({ type, size = "sm" }: { type: ResourceType; size?: "sm" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground",
        size === "lg" ? "size-10" : "size-8",
      )}
    >
      <TypeIcon type={type} className={size === "lg" ? "size-5" : "size-4"} />
    </span>
  );
}

/** One block of a sheet: a small heading, an optional meta or action, and its content. */
export function SheetSection({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {meta ? <span className="text-xs text-muted-foreground">{meta}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** Label / value rows inside a hairline card. */
export function KeyRows({
  rows,
}: {
  rows: ReadonlyArray<{ key: string; label: string; value: ReactNode; block?: boolean }>;
}) {
  return (
    <dl className="divide-y rounded-xl bg-card shadow-card">
      {rows.map((row) =>
        row.block ? (
          <div key={row.key} className="space-y-0.5 px-4 py-2.5 text-sm">
            <dt className="text-xs text-muted-foreground">{row.label}</dt>
            <dd className="whitespace-pre-line text-foreground">{row.value}</dd>
          </div>
        ) : (
          <div key={row.key} className="flex items-start justify-between gap-4 px-4 py-2.5 text-sm">
            <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
            <dd className="min-w-0 text-right font-medium text-foreground">{row.value}</dd>
          </div>
        ),
      )}
    </dl>
  );
}

/** One quiet line with a lock: why something cannot be changed. */
export function ReadOnlyLine({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 text-sm text-muted-foreground", className)}>
      <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** Words of a resource: meta line, scope, dates and read-only reasons. */
export function useResourceWords() {
  const t = useTranslations("ops.resources");
  const locale = useLocale();
  const format = useFormatter();

  function meta(item: Pick<ResourceItem, "resource_type" | "file_name" | "file_size" | "external_url">): string {
    const m = resourceMeta(item, locale);
    if (m.kind === "text") return t("list.textInApp");
    if (m.kind === "link") return m.host ?? t("types.video_link");
    return [m.ext, m.size].filter(Boolean).join(" · ") || t(`types.${item.resource_type}`);
  }

  function scopeName(item: Pick<ResourceItem, "scope_level" | "scope_name">): string {
    if (item.scope_level === "system") return t("list.wholeSystem");
    return item.scope_name ?? t(`levels.${item.scope_level}`);
  }

  function shortDate(iso: string | null | undefined): string {
    if (!iso) return "";
    const date = new Date(iso);
    const sameYear = date.getFullYear() === new Date().getFullYear();
    return format.dateTime(date, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  }

  function longDate(iso: string | null | undefined): string {
    if (!iso) return "";
    return format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function readOnly(reason: ReadOnlyReason | null): string | null {
    if (!reason) return null;
    switch (reason.key) {
      case "otherTerritory":
      case "restoreOther":
        return t(`readOnly.${reason.key}`, { level: t(`levelsLower.${reason.level}`), name: reason.name });
      default:
        return t(`readOnly.${reason.key}`);
    }
  }

  return { meta, scopeName, shortDate, longDate, readOnly, n: (value: number) => formatNumber(value, locale) };
}
