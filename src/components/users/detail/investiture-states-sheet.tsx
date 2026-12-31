"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { investitureStatusIntent } from "@/lib/users/formative-status";
import { investitureSheetStates } from "@/lib/users/current-class";
import { cn } from "@/lib/utils";

/**
 * The current investiture state as a chip. Tapping it opens a sheet with every
 * state and what each one means, the current one marked: a plain list, never a
 * segmented bar or a timeline.
 */
export function InvestitureStatesSheet({ status }: { status: string }) {
  const t = useTranslations("people.userDetail.investiture");
  const tState = useTranslations("users.pages.detail.classesTab.statusClass");
  const tDescription = useTranslations("people.userDetail.investiture.states");
  const [open, setOpen] = useState(false);

  // Statuses come from the API: an unknown one shows raw instead of failing.
  const stateLabel = (code: string) =>
    tState.has(code as Parameters<typeof tState>[0]) ? tState(code as Parameters<typeof tState>[0]) : code;
  const stateDescription = (code: string) =>
    tDescription.has(code as Parameters<typeof tDescription>[0])
      ? tDescription(code as Parameters<typeof tDescription>[0])
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("chipLabel", { state: stateLabel(status) })}
        className="self-start rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <StatusBadge intent={investitureStatusIntent(status)} label={stateLabel(status)} size="sm" />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="gap-0 overflow-y-auto data-[side=right]:sm:max-w-md">
          <SheetHeader className="border-b px-6 py-5">
            <SheetTitle>{t("title")}</SheetTitle>
            <SheetDescription>{t("description")}</SheetDescription>
          </SheetHeader>
          <ol className="divide-y">
            {investitureSheetStates(status).map((code) => (
              <li
                key={code}
                aria-current={code === status ? "true" : undefined}
                className={cn("space-y-1.5 px-6 py-3.5", code === status && "bg-muted/50")}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge intent={investitureStatusIntent(code)} label={stateLabel(code)} size="sm" />
                  {code === status ? (
                    <span className="font-medium text-muted-foreground text-xs">{t("current")}</span>
                  ) : null}
                </div>
                {stateDescription(code) ? (
                  <p className="text-muted-foreground text-sm">{stateDescription(code)}</p>
                ) : null}
              </li>
            ))}
          </ol>
        </SheetContent>
      </Sheet>
    </>
  );
}
