import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Pressable filter pill used above the club detail lists. */
export function FilterChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-[1.875rem] items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 font-medium text-xs transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        pressed
          ? "border-transparent bg-primary-soft text-primary-soft-foreground"
          : "border-border bg-card text-foreground hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

export function ChipCount({ value }: { value: number }) {
  return <span className="font-normal tabular-nums opacity-75">{value}</span>;
}
