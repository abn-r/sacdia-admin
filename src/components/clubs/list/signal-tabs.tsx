"use client";

import { useRef, type KeyboardEvent } from "react";

import { useOverflowTabs } from "@/hooks/use-overflow-tabs";
import type { ClubSignalKey } from "@/lib/api/clubs";
import { cn } from "@/lib/utils";

export type SignalTab = {
  value: ClubSignalKey;
  label: string;
  /** Clubs with this pending; a zero stays visible and clickable. */
  count: number;
};

/**
 * Underline tabs of the clubs list. The count follows the label in muted
 * tabular figures at text size: no pill and no tinted box. Below 640 px the row
 * scrolls sideways without wrapping, its clipped edge fades out, the active tab
 * stays in view and every tab is at least 40 px tall.
 */
export function SignalTabs({
  tabs,
  active,
  onSelect,
  ariaLabel,
  panelId,
}: {
  tabs: SignalTab[];
  active: ClubSignalKey;
  onSelect: (value: ClubSignalKey) => void;
  ariaLabel: string;
  /** Id of the panel the tabs control. */
  panelId: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabRow = useOverflowTabs(active, tabs.length);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabs.length - 1;
    const target =
      event.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : event.key === "ArrowLeft"
          ? (index - 1 + tabs.length) % tabs.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (target === null) return;
    event.preventDefault();
    refs.current[target]?.focus();
    onSelect(tabs[target].value);
  }

  return (
    // The rule sits on the wrapper so the edge fade clips the tabs, not the line.
    <div className="min-w-0 border-b">
      <div
        {...tabRow}
        role="tablist"
        aria-label={ariaLabel}
        className="-mb-px flex items-center overflow-x-auto overscroll-x-contain"
      >
        {tabs.map((tab, index) => {
          const selected = tab.value === active;
          return (
            <button
              key={tab.value}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`clubs-tab-${tab.value}`}
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => onSelect(tab.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 font-medium text-sm outline-none transition-colors focus-visible:rounded-sm focus-visible:ring-[3px] focus-visible:ring-ring/50",
                selected
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              <span className="font-normal text-muted-foreground tabular-nums">{tab.count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
