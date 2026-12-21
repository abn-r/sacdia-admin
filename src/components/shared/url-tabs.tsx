"use client";

import { useCallback, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { useEdgeFade } from "@/hooks/use-edge-fade";
import { cn } from "@/lib/utils";

/** Room kept beside the active tab so it never sits under the edge fade. */
const ACTIVE_TAB_INSET = 24;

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

/** Scrolls the tab row just enough to show the active tab clear of the fade. */
function revealActiveTab(list: HTMLElement) {
  const tab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
  if (!tab) return;
  const box = list.getBoundingClientRect();
  const rect = tab.getBoundingClientRect();
  const start = rect.left - box.left + list.scrollLeft;
  const end = start + rect.width;
  if (start - ACTIVE_TAB_INSET < list.scrollLeft) {
    list.scrollLeft = Math.max(0, start - ACTIVE_TAB_INSET);
  } else if (end + ACTIVE_TAB_INSET > list.scrollLeft + list.clientWidth) {
    list.scrollLeft = end + ACTIVE_TAB_INSET - list.clientWidth;
  }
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
  const { attach, element, edges, style } = useEdgeFade();

  // On a narrow screen the row scrolls sideways: keep the active tab in view,
  // again when a tab resizes (counts arrive after the first paint).
  const tabCount = tabs.length;
  useEffect(() => {
    if (!element || tabCount === 0) return;
    revealActiveTab(element);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => revealActiveTab(element));
    observer.observe(element);
    for (const tab of element.children) observer.observe(tab);
    return () => observer.disconnect();
  }, [element, active, tabCount]);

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
        ref={attach}
        role="tablist"
        aria-label={ariaLabel}
        data-overflow-start={edges.start || undefined}
        data-overflow-end={edges.end || undefined}
        style={style}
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
