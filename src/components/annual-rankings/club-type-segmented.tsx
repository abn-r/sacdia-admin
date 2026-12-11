"use client";

import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { cn } from "@/lib/utils";

export type ClubTypeSegmentedOption = {
  value: number;
  label: string;
  /** Club type name for the logo when the label is something else. */
  typeName?: string;
};

/**
 * Club type picker of «Progreso anual»: the shared Segmented look with the
 * official logo before each name. Below `sm` it takes the full width in equal
 * columns and the names wrap, so «Guías Mayores» never clips at 375 px.
 * A radio group: arrows move, one stop in the tab order.
 */
export function ClubTypeSegmented({
  options,
  value,
  onChange,
  label,
  labelledBy,
  className,
}: {
  options: ClubTypeSegmentedOption[];
  value: number;
  onChange: (value: number) => void;
  label?: string;
  labelledBy?: string;
  className?: string;
}) {
  function move(from: number, delta: number, group: HTMLElement | null) {
    const target = (from + delta + options.length) % options.length;
    const next = options[target];
    if (!next) return;
    onChange(next.value);
    (group?.children[target] as HTMLElement | undefined)?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      className={cn("grid w-full gap-1 rounded-lg bg-muted p-1 sm:inline-flex sm:w-fit sm:max-w-full", className)}
      style={{ gridTemplateColumns: `repeat(${Math.max(options.length, 1)}, minmax(0, 1fr))` }}
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                move(index, 1, event.currentTarget.parentElement);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                move(index, -1, event.currentTarget.parentElement);
              }
            }}
            className={cn(
              "flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-center text-xs leading-tight font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:min-h-8 sm:px-3 sm:text-sm sm:whitespace-nowrap",
              checked ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <ClubTypeLogo name={option.typeName ?? option.label} height={14} />
            <span className="min-w-0 break-words">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
