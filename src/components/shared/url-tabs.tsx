"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { useOverflowTabs } from "@/hooks/use-overflow-tabs";
import { cn } from "@/lib/utils";

export interface UrlTabItem {
  value: string;
  label: string;
  count?: number;
  /** `destructive` paints the count in the error colour (e.g. failed events). */
  countTone?: "destructive";
  /** Something in this tab needs attention: shows an alert icon with this accessible label. */
  alertLabel?: string;
  /** Overrides the computed URL (e.g. when the tab changes the path). */
  href?: string;
}

export interface UrlTabsProps {
  param?: string;
  tabs: UrlTabItem[];
  defaultValue: string;
  className?: string;
  ariaLabel?: string;
  /**
   * Active tab decided by the server. Needed under an intercepted modal route,
   * whose URL no longer carries the background page's `?tab=`.
   */
  value?: string;
}

/** Active value of a URL-driven tab group, for rendering the matching content. */
export function useUrlTab(param = "tab", defaultValue: string): string {
  const searchParams = useSearchParams();
  return searchParams?.get(param) ?? defaultValue;
}

export function UrlTabs({ param = "tab", tabs, defaultValue, className, ariaLabel, value }: UrlTabsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fromUrl = useUrlTab(param, defaultValue);
  const active = value ?? fromUrl;
  // On a narrow screen the row scrolls sideways with a fading edge, keeping the
  // active tab in view.
  const tabRow = useOverflowTabs(active, tabs.length);

  const select = useCallback(
    (tab: UrlTabItem) => {
      if (tab.href) {
        router.replace(tab.href, { scroll: false });
        return;
      }
      const next = new URLSearchParams(searchParams?.toString() ?? "");
      if (tab.value === defaultValue) next.delete(param);
      else next.set(param, tab.value);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams, param, defaultValue],
  );

  return (
    // The rule sits on the wrapper so the edge fade clips the tabs, not the line.
    <div className={cn("min-w-0 border-b", className)}>
      <div
        {...tabRow}
        role="tablist"
        aria-label={ariaLabel}
        className="-mb-px flex items-center gap-1 overflow-x-auto overscroll-x-contain"
      >
        {tabs.map((tab) => {
          const isActive = tab.value === active;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => select(tab)}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 font-medium text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                isActive
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              {tab.alertLabel !== undefined && (
                <AlertCircle role="img" aria-label={tab.alertLabel} className="size-3.5 text-warning" />
              )}
              {tab.count !== undefined && (
                <span
                  className={cn(
                    "rounded-full px-1.5 font-medium text-2xs tabular-nums leading-5",
                    tab.countTone === "destructive"
                      ? "bg-destructive/10 text-destructive"
                      : isActive
                        ? "bg-primary-soft text-primary-soft-foreground"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
