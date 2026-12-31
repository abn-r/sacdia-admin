import type { ReactNode } from "react";
import { AlertTriangle, Info } from "lucide-react";

import { cn } from "@/lib/utils";

type InlineNoticeProps = {
  tone?: "warning" | "info";
  children: ReactNode;
  /** Right-aligned or stacked action (a button or a link). */
  action?: ReactNode;
  className?: string;
};

/**
 * Quiet notice for a block: faint tint, the tone lives in the icon. Not a
 * toast and not a side-striped card.
 */
export function InlineNotice({
  tone = "warning",
  children,
  action,
  className,
}: InlineNoticeProps) {
  const Icon = tone === "warning" ? AlertTriangle : Info;
  return (
    <div
      role="status"
      data-slot="inline-notice"
      data-tone={tone}
      className={cn(
        "flex flex-col gap-3 rounded-lg border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between",
        tone === "warning"
          ? "border-warning/40 bg-warning/10"
          : "border-info/30 bg-info/5",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon
          aria-hidden
          className={cn(
            "mt-0.5 size-4 shrink-0",
            tone === "warning" ? "text-warning" : "text-info",
          )}
        />
        <div className="min-w-0 text-foreground">{children}</div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
