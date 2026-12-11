import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Summary field: the tinted block that opens a screen and answers its first
 * question with one big number, a stacked bar and its legend, plus an
 * optional aside list and a foot line (mockup `ui.field`).
 *
 * Variants:
 * - `default`: main column + aside column (stacks on phones).
 * - `single`: one column, no aside.
 * - `wide`: main column takes the full width; `lines` render inside it (Inicio).
 * - `narrow`: smaller lead number for a field that shares a row.
 *
 * Colors come from `BarTone`, never from hex: the scale goes from the darkest
 * (best) to the lightest, `none` is grey, `track` is the empty rail and `gap`
 * marks what needs attention.
 */

export type BarTone =
  | "ramp-1"
  | "ramp-2"
  | "ramp-3"
  | "ramp-4"
  | "none"
  | "track"
  | "gap";

const TONE_CLASS: Record<BarTone, string> = {
  "ramp-1": "bg-primary-soft-foreground",
  "ramp-2": "bg-chart-1",
  "ramp-3": "bg-chart-1/60",
  "ramp-4": "bg-chart-1/35",
  none: "bg-muted-foreground/40",
  track: "bg-primary-track",
  gap: "bg-warning",
};

export function barToneClass(tone: BarTone): string {
  return TONE_CLASS[tone];
}

export type BarSegment = {
  key: string;
  label: string;
  value: number;
  tone: BarTone;
};

export type BarMarker = {
  key: string;
  label: string;
  /** Position on the bar, 0-1. */
  at: number;
};

export type StackedBarProps = {
  segments: readonly BarSegment[];
  /** Full length of the bar; defaults to the sum. Any rest shows as the empty rail. */
  total?: number;
  /** Required: states the numbers the bar draws (`role="img"`). */
  ariaLabel: string;
  /** Labelled ticks under the bar (tier thresholds on a club's points). */
  markers?: readonly BarMarker[];
  className?: string;
};

/** Share of the bar as a CSS width; rounded so float noise never reaches the style. */
function widthOf(value: number, length: number): string {
  return `${Math.round((value / length) * 10000) / 100}%`;
}

/** Horizontal bar with one segment per value. Zero segments are not drawn. */
export function StackedBar({ segments, total, ariaLabel, markers, className }: StackedBarProps) {
  const sum = segments.reduce((acc, segment) => acc + Math.max(0, segment.value), 0);
  const length = Math.max(total ?? sum, sum, 0);
  const visible = segments.filter((segment) => segment.value > 0);

  return (
    <div className={cn("space-y-1", className)}>
      <div role="img" aria-label={ariaLabel} className="relative">
        <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-primary-track">
          {length > 0
            ? visible.map((segment) => (
                <span
                  key={segment.key}
                  data-tone={segment.tone}
                  className={cn("h-full first:rounded-l-full last:rounded-r-full", TONE_CLASS[segment.tone])}
                  style={{ width: widthOf(segment.value, length) }}
                />
              ))
            : null}
        </div>
        {markers?.map((marker) => (
          <span
            key={marker.key}
            aria-hidden
            className="absolute top-0 h-3.5 w-px -translate-x-1/2 bg-foreground/50"
            style={{ left: `${Math.min(1, Math.max(0, marker.at)) * 100}%` }}
          />
        ))}
      </div>
      {markers && markers.length > 0 ? (
        <div aria-hidden className="relative h-4 text-xs text-muted-foreground">
          {markers.map((marker) => (
            <span
              key={marker.key}
              className="absolute -translate-x-1/2 whitespace-nowrap"
              style={{ left: `${Math.min(0.94, Math.max(0.06, marker.at)) * 100}%` }}
            >
              {marker.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export type BarLegendItem = {
  key: string;
  label: string;
  value: ReactNode;
  tone: BarTone;
};

/** Swatch, label and bold value per segment. Hidden from screen readers: the bar already states the numbers. */
export function BarLegend({ items, className }: { items: readonly BarLegendItem[]; className?: string }) {
  if (items.length === 0) return null;
  return (
    <ul aria-hidden className={cn("flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground", className)}>
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-1.5">
          <span className={cn("size-2.5 shrink-0 rounded-[3px]", TONE_CLASS[item.tone])} />
          <span>{item.label}</span>
          <span className="font-semibold text-foreground tabular-nums">{item.value}</span>
        </li>
      ))}
    </ul>
  );
}

export type SummaryFieldVariant = "default" | "single" | "wide" | "narrow";

export type SummaryFieldProps = {
  /** Heading of the field (an `h2` unless `headingLevel` says otherwise). */
  title: ReactNode;
  headingLevel?: 2 | 3;
  /** Muted line at the right of the title: year, counts, source. */
  meta?: ReactNode;
  /** Big number and the words that say what it counts. */
  lead?: { value: ReactNode; text?: ReactNode };
  /** Usually a `StackedBar`. */
  bar?: ReactNode;
  /** Usually a `BarLegend`. */
  legend?: ReactNode;
  /** Extra content of the main column, under the legend. */
  children?: ReactNode;
  /** Right column with its own heading (list of names, sources…). */
  aside?: { title: ReactNode; children: ReactNode };
  /** Lines inside the main column (`wide` variant, e.g. queues in Inicio). */
  lines?: { title?: ReactNode; children: ReactNode };
  /** Full-width line under a divider: what is left out, a note, an action. */
  foot?: ReactNode;
  variant?: SummaryFieldVariant;
  /**
   * Fill the height of its grid cell and keep the foot at the bottom, so two
   * fields side by side (Inicio) end on the same line.
   */
  stretch?: boolean;
  className?: string;
  "aria-label"?: string;
};

export function SummaryField({
  title,
  headingLevel = 2,
  meta,
  lead,
  bar,
  legend,
  children,
  aside,
  lines,
  foot,
  variant = "default",
  stretch = false,
  className,
  "aria-label": ariaLabel,
}: SummaryFieldProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const withAside = Boolean(aside) && (variant === "default" || variant === "narrow");

  return (
    <section
      aria-label={ariaLabel}
      data-slot="summary-field"
      data-variant={variant}
      className={cn("rounded-2xl bg-primary-soft p-5 sm:p-6", stretch && "flex h-full flex-col", className)}
    >
      <div
        className={cn(
          "grid gap-6",
          stretch && "flex-1 content-start",
          withAside && "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-10",
        )}
      >
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <Heading className="text-base font-semibold tracking-tight text-foreground">{title}</Heading>
            {meta ? <p className="text-sm text-muted-foreground">{meta}</p> : null}
          </div>
          {lead ? (
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span
                className={cn(
                  "font-semibold tracking-tight text-foreground tabular-nums",
                  variant === "narrow" ? "text-[28px] leading-8" : "text-[28px] leading-8 sm:text-4xl",
                )}
              >
                {lead.value}
              </span>
              {lead.text ? <span className="text-base text-muted-foreground">{lead.text}</span> : null}
            </p>
          ) : null}
          {bar}
          {legend}
          {children}
          {lines && variant === "wide" ? (
            <div className="space-y-2">
              {lines.title ? <h3 className="text-sm font-semibold text-foreground">{lines.title}</h3> : null}
              {lines.children}
            </div>
          ) : null}
        </div>
        {withAside && aside ? (
          <div className="min-w-0 space-y-2">
            <h3 className="text-sm font-semibold text-foreground">{aside.title}</h3>
            {aside.children}
          </div>
        ) : null}
      </div>
      {foot ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-primary-track pt-4 text-sm text-muted-foreground">
          {foot}
        </div>
      ) : null}
    </section>
  );
}

/** List with track dividers for the aside of a `SummaryField`. */
export function SummaryFieldList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn("divide-y divide-primary-track", className)}>{children}</ul>;
}

/** One row of a `SummaryFieldList`: name (and sub line) left, value right. */
export function SummaryFieldListItem({
  label,
  sub,
  value,
  className,
}: {
  label: ReactNode;
  sub?: ReactNode;
  value?: ReactNode;
  className?: string;
}) {
  return (
    <li className={cn("flex items-center justify-between gap-4 py-2 text-sm", className)}>
      <span className="min-w-0">
        <span className="block truncate font-medium text-foreground">{label}</span>
        {sub ? <span className="block truncate text-xs text-muted-foreground">{sub}</span> : null}
      </span>
      {value !== undefined ? <span className="shrink-0 text-right text-muted-foreground tabular-nums">{value}</span> : null}
    </li>
  );
}
