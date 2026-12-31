"use client";

import { useEffect } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { cn } from "@/lib/utils";

function typingIn(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

/**
 * Previous/next buttons for a review sheet, placed left of its close button.
 * While the sheet is open, `k` and `j` move up and down the list too (not while
 * typing, and never with a modifier key).
 */
export function QueueSheetNav({
  navigation,
  disabled = false,
  className,
}: {
  navigation: QueueNavigation;
  /** Blocks moving while a decision is being saved. */
  disabled?: boolean;
  className?: string;
}) {
  const t = useTranslations("queues.kit.sheet");
  const { hasPrev, hasNext, prev, next, position } = navigation;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (disabled || event.metaKey || event.ctrlKey || event.altKey || typingIn(event.target)) return;
      if (event.key === "j" && hasNext) {
        event.preventDefault();
        next();
      } else if (event.key === "k" && hasPrev) {
        event.preventDefault();
        prev();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [disabled, hasNext, hasPrev, next, prev]);

  return (
    <div className={cn("absolute top-4 right-12 flex items-center gap-0.5", className)}>
      {position ? (
        <span className="mr-1 text-xs text-muted-foreground tabular-nums" aria-live="polite">
          {t("position", { index: position.index, total: position.total })}
        </span>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("previous")}
        title={t("previousKey")}
        disabled={disabled || !hasPrev}
        onClick={prev}
      >
        <ChevronUp aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("next")}
        title={t("nextKey")}
        disabled={disabled || !hasNext}
        onClick={next}
      >
        <ChevronDown aria-hidden="true" />
      </Button>
    </div>
  );
}
