"use client";

import { useEffect, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMinWidth } from "@/hooks/use-min-width";
import { cn } from "@/lib/utils";

/** From this width the sheet sits beside the list and the list stays usable. */
export const SHEET_PANE_MIN_WIDTH = 1200;
/** Room the list leaves for the sheet when it sits beside it. */
export const SHEET_PANE_PADDING = "min-[1200px]:pr-[32rem]";

export type SheetWalk = {
  /** 0-based. */
  index: number;
  total: number;
  onPrev: (() => void) | null;
  onNext: (() => void) | null;
};

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
    Boolean(target.closest("[role=menu],[role=listbox],[role=alertdialog]"))
  );
}

/**
 * Side sheet of «Por atender»: one row of the list at a time, with
 * «Anterior / N de M / Siguiente» and ↑/↓. Beside the list from 1200px,
 * modal below and full screen on phones. Escape closes it.
 */
export function AttentionSheet({
  open,
  onClose,
  title,
  description,
  leading,
  chips,
  links,
  walk,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  leading?: ReactNode;
  chips?: ReactNode;
  links?: ReactNode;
  walk: SheetWalk | null;
  children: ReactNode;
}) {
  const t = useTranslations("reportsBoard.sheet");
  const pane = useMinWidth(SHEET_PANE_MIN_WIDTH);

  useEffect(() => {
    if (!open || !walk) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || isTyping(event.target)) return;
      if (event.key === "ArrowDown" && walk.onNext) {
        event.preventDefault();
        walk.onNext();
      } else if (event.key === "ArrowUp" && walk.onPrev) {
        event.preventDefault();
        walk.onPrev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, walk]);

  return (
    <Sheet open={open} onOpenChange={(next) => (next ? undefined : onClose())} modal={!pane}>
      <SheetContent
        side="right"
        className={cn(
          "gap-0 p-0 data-[side=right]:max-sm:w-full data-[side=right]:sm:max-w-lg",
          pane && "shadow-lg",
        )}
        onInteractOutside={(event) => {
          // Beside the list, clicking another row changes the sheet instead of closing it.
          if (pane) event.preventDefault();
        }}
      >
        <SheetHeader className="flex-row items-start gap-3 border-b p-5 pr-14">
          {leading}
          <div className="min-w-0 space-y-1">
            <SheetTitle className="font-semibold text-base tracking-tight">{title}</SheetTitle>
            {description ? (
              <SheetDescription className="text-muted-foreground text-sm">{description}</SheetDescription>
            ) : null}
            {chips ? <div className="flex flex-wrap gap-1 pt-1">{chips}</div> : null}
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">{children}</div>
        {links ? <div className="flex flex-wrap gap-2 border-t px-5 py-3">{links}</div> : null}
        {walk ? (
          <div role="group" aria-label={t("nav")} className="flex items-center justify-between gap-2 border-t px-5 py-3">
            <Button type="button" variant="outline" size="sm" disabled={!walk.onPrev} onClick={walk.onPrev ?? undefined}>
              <ArrowLeft aria-hidden />
              <span className="max-sm:sr-only">{t("prev")}</span>
            </Button>
            <span className="text-muted-foreground text-sm tabular-nums" aria-live="polite">
              {t("position", { index: walk.index + 1, total: walk.total })}
            </span>
            <Button type="button" variant="outline" size="sm" disabled={!walk.onNext} onClick={walk.onNext ?? undefined}>
              <span className="max-sm:sr-only">{t("next")}</span>
              <ArrowRight aria-hidden />
            </Button>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

/** Previous / next over a frozen list of ids. */
export function walkOf(ids: readonly number[], current: number | undefined, go: (id: number) => void): SheetWalk | null {
  if (current === undefined) return null;
  const index = ids.indexOf(current);
  if (index < 0) return null;
  const prev = ids[index - 1];
  const next = ids[index + 1];
  return {
    index,
    total: ids.length,
    onPrev: prev !== undefined ? () => go(prev) : null,
    onNext: next !== undefined ? () => go(next) : null,
  };
}
