"use client";

import type { ReactNode } from "react";
import {
  Award,
  Bell,
  Building2,
  Calendar,
  ClipboardCheck,
  Clock,
  Globe,
  History,
  User,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatNumber, useFormatPercent } from "@/lib/format-locale";
import { StatusBadge } from "@/components/ui/status-badge";
import { barToneClass } from "@/components/shared/summary-field";
import type { NotificationDestKind } from "@/lib/api/notifications";
import { pctOf } from "@/lib/notifications/display";
import { cn } from "@/lib/utils";

/*
 * Small pieces the Notificaciones list and sheets share. Colors come from
 * tokens only; icon tiles are muted marks that name the destination (DS §0).
 */

const DEST_ICON: Record<NotificationDestKind, LucideIcon> = {
  user: User,
  territory_role: Users,
  all: Globe,
  club_section: Building2,
};

const CATEGORY_ICON: Record<string, LucideIcon> = {
  activities: Calendar,
  achievements: Award,
  approvals: ClipboardCheck,
  invitations: UserPlus,
  reminders: Clock,
};

export function destIcon(kind: NotificationDestKind): LucideIcon {
  return DEST_ICON[kind] ?? Bell;
}

export function categoryIcon(category: string | null | undefined, legacy = false): LucideIcon {
  if (legacy) return History;
  return (category && CATEGORY_ICON[category]) || Bell;
}

/** Muted square that identifies what a row is (a destination or a category). */
export function RowIcon({ icon: Icon, size = "sm" }: { icon: LucideIcon; size?: "sm" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground",
        size === "lg" ? "size-10" : "size-8",
      )}
    >
      <Icon className={size === "lg" ? "size-5" : "size-4"} />
    </span>
  );
}

export function useNumber() {
  const formatNumber = useFormatNumber();
  const formatPercent = useFormatPercent();
  return {
    n: (value: number) => formatNumber(value),
    pct: (part: number, total: number) => formatPercent(pctOf(part, total), 0),
  };
}

/** «38 %» over «46 de 120», or «En cola» while the send is still queued. */
export function ReadShare({ read, total, queued = 0 }: { read: number; total: number; queued?: number }) {
  const t = useTranslations("notifications.common");
  const { n, pct } = useNumber();
  if (queued > 0 && read === 0) {
    return <StatusBadge intent="info" icon={Clock} size="sm" label={t("queued")} />;
  }
  return (
    <span className="flex flex-col items-end leading-tight">
      <span className="font-semibold text-foreground tabular-nums">{pct(read, total)}</span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {t("readOf", { read: n(read), total: n(total) })}
      </span>
    </span>
  );
}

/** Thin read bar with its percent; the label states the numbers. */
export function ReadMeter({ read, total, label }: { read: number; total: number; label: string }) {
  const { pct } = useNumber();
  const share = pctOf(read, total);
  return (
    <span className="flex items-center gap-3">
      <span role="img" aria-label={label} className={cn("h-1.5 w-14 overflow-hidden rounded-full", barToneClass("track"))}>
        <span className={cn("block h-full rounded-full", barToneClass("ramp-1"))} style={{ width: `${share}%` }} />
      </span>
      <span className="w-10 text-right text-sm text-muted-foreground tabular-nums">{pct(read, total)}</span>
    </span>
  );
}

export type Fact = { key: string; label: string; value: ReactNode; sub?: ReactNode };

const FACT_COLS: Record<number, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
};

/** Key figures at the top of a sheet. */
export function Facts({ items }: { items: readonly Fact[] }) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-muted/60 p-4",
        FACT_COLS[items.length] ?? "sm:grid-cols-4",
      )}
    >
      {items.map((item) => (
        <div key={item.key} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="mt-0.5 text-xl font-semibold tracking-tight text-foreground tabular-nums">{item.value}</dd>
          {item.sub ? <dd className="text-xs text-muted-foreground tabular-nums">{item.sub}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** One block of a sheet: a small heading, optional meta and its content. */
export function SheetSection({
  title,
  meta,
  children,
  id,
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section className="space-y-2" aria-labelledby={id ? `${id}-title` : undefined} id={id}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h3 id={id ? `${id}-title` : undefined} className="text-sm font-semibold text-foreground">
          {title}
        </h3>
        {meta ? <span className="text-xs text-muted-foreground">{meta}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** Label / value rows inside a hairline card. */
export function KeyRows({ rows }: { rows: ReadonlyArray<{ key: string; label: string; value: ReactNode }> }) {
  return (
    <dl className="divide-y rounded-xl bg-card shadow-card">
      {rows.map((row) => (
        <div key={row.key} className="flex items-start justify-between gap-4 px-4 py-2.5 text-sm">
          <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
          <dd className="min-w-0 text-right font-medium text-foreground">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** List rows (name, sub line, value) inside a hairline card. */
export function CardList({
  items,
  empty,
}: {
  items: ReadonlyArray<{ key: string; title: ReactNode; sub?: ReactNode; side?: ReactNode; lead?: ReactNode }>;
  empty?: string;
}) {
  if (items.length === 0) {
    return empty ? (
      <p className="rounded-xl bg-card px-4 py-3 text-sm text-muted-foreground shadow-card">{empty}</p>
    ) : null;
  }
  return (
    <ul className="divide-y rounded-xl bg-card shadow-card">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3 px-4 py-2.5 text-sm">
          {item.lead}
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-foreground">{item.title}</span>
            {item.sub ? <span className="block truncate text-xs text-muted-foreground">{item.sub}</span> : null}
          </span>
          {item.side !== undefined ? <span className="shrink-0 text-right">{item.side}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Shimmer blocks of a sheet while its data loads. */
export function SheetSkeleton() {
  return (
    <div aria-busy className="space-y-5 px-6 py-5">
      <div className="grid grid-cols-3 gap-4 rounded-xl bg-muted/60 p-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2">
            <div className="h-3 w-16 animate-pulse rounded bg-muted-foreground/15" />
            <div className="h-5 w-20 animate-pulse rounded bg-muted-foreground/15" />
          </div>
        ))}
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="space-y-2">
          <div className="h-3 w-28 animate-pulse rounded bg-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
        </div>
      ))}
    </div>
  );
}
