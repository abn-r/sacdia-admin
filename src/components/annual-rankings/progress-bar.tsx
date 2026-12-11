import { clampPercent } from "@/lib/progress/annual";
import { cn } from "@/lib/utils";

/**
 * Row meter of «Progreso anual»: blue fill on a muted rail. `gap` marks a value
 * that needs support (sections under 50 %). The value is also written next to it.
 */
export function ProgressBar({
  value,
  label,
  tone = "default",
  className,
}: {
  value: number;
  label: string;
  tone?: "default" | "gap";
  className?: string;
}) {
  const percent = clampPercent(value);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none",
          tone === "gap" ? "bg-warning" : "bg-chart-1",
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
