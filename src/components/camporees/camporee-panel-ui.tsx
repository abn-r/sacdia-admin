import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small label above a grouped list, with an optional link or action on the right. */
export function GroupLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-7 items-center justify-between gap-2 px-0.5">
      <h3 className="font-semibold text-[13px] text-muted-foreground leading-[18px]">{children}</h3>
      {aside}
    </div>
  );
}

/** Link-styled text for the right side of a GroupLabel. */
export function LabelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} prefetch={false} className="font-medium text-[13px] text-primary hover:underline">
      {children}
    </Link>
  );
}

export function LabelButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="font-medium text-[13px] text-primary outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {children}
    </button>
  );
}

/** One grouped list: rows separated by lines, no inner cards. */
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("divide-y overflow-hidden rounded-xl bg-card shadow-card", className)}>{children}</div>
  );
}

export function ValueRow({
  label,
  children,
  wrap = false,
}: {
  label: ReactNode;
  children: ReactNode;
  wrap?: boolean;
}) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-4 px-3.5 py-2.5 text-sm">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 text-right font-medium tabular-nums", wrap && "whitespace-pre-line")}>
        {children}
      </span>
    </div>
  );
}

export type Tone = "info" | "warning" | "neutral";

const TONE: Record<Tone, string> = {
  info: "bg-primary/10 text-primary",
  warning: "bg-warning/10 text-warning",
  neutral: "bg-muted text-muted-foreground",
};

export function Tile({ icon: Icon, tone = "neutral" }: { icon: LucideIcon; tone?: Tone }) {
  return (
    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", TONE[tone])}>
      <Icon className="size-4" aria-hidden="true" />
    </span>
  );
}

const ROW =
  "flex min-h-12 w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset";

/**
 * A row that goes somewhere: a link (`href`) or a button (`onClick`).
 * `trailing` is the value shown before the chevron.
 */
export function LinkRow({
  href,
  onClick,
  icon,
  tone,
  title,
  subtitle,
  trailing,
}: {
  href?: string;
  onClick?: () => void;
  icon?: LucideIcon;
  tone?: Tone;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
}) {
  const body = (
    <>
      {icon && <Tile icon={icon} tone={tone} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        {subtitle && <span className="block truncate text-[13px] text-muted-foreground">{subtitle}</span>}
      </span>
      {trailing && <span className="flex shrink-0 items-center gap-2 text-muted-foreground tabular-nums">{trailing}</span>}
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </>
  );
  if (href) {
    return (
      <Link href={href} prefetch={false} className={cn(ROW, "hover:bg-muted/50")}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cn(ROW, "hover:bg-muted/50")}>
      {body}
    </button>
  );
}

/** A row that only informs (no navigation). */
export function InfoRow({
  icon,
  tone,
  title,
  subtitle,
  end,
}: {
  icon?: LucideIcon;
  tone?: Tone;
  title: ReactNode;
  subtitle?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <div className="flex min-h-12 items-center gap-3 px-3.5 py-2.5 text-sm">
      {icon && <Tile icon={icon} tone={tone} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        {subtitle && <span className="block truncate text-[13px] text-muted-foreground">{subtitle}</span>}
      </span>
      {end && <span className="flex shrink-0 items-center gap-2">{end}</span>}
    </div>
  );
}

/** Empty or explanatory state inside a Group. */
export function StateRow({
  icon,
  tone = "neutral",
  title,
  text,
  children,
}: {
  icon: LucideIcon;
  tone?: Tone;
  title: ReactNode;
  text?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 px-3.5 py-4 text-sm">
      <Tile icon={icon} tone={tone} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium">{title}</p>
        {text && <p className="text-muted-foreground">{text}</p>}
        {children && <div className="pt-1.5">{children}</div>}
      </div>
    </div>
  );
}

/** Two columns on wide screens, stacked on narrow ones. */
export function Cols({
  left,
  right,
  wideLeft = false,
}: {
  left: ReactNode;
  right: ReactNode;
  /** Two thirds for the left side, when it holds wide tables. */
  wideLeft?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid items-start gap-6",
        wideLeft ? "lg:grid-cols-[2fr_1fr]" : "lg:grid-cols-2",
      )}
    >
      <div className="min-w-0 space-y-6">{left}</div>
      <div className="min-w-0 space-y-6">{right}</div>
    </div>
  );
}

export function Lead({ title, subtitle }: { title: ReactNode; subtitle?: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <h2 className="font-semibold text-xl tracking-tight">{title}</h2>
      {subtitle && <p className="text-muted-foreground text-sm">{subtitle}</p>}
    </div>
  );
}

/** "3 de 18" with a thin bar. */
export function Meter({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      <span
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label={label}
        className="h-1.5 w-16 overflow-hidden rounded-full bg-muted"
      >
        <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </span>
      <span>{label}</span>
    </span>
  );
}
