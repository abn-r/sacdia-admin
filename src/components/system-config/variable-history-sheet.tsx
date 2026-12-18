"use client";

import { useFormatter, useTranslations } from "next-intl";
import { ArrowRight, Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { SystemConfig, SystemConfigHistoryEntry } from "@/lib/api/system-config";
import { sortHistory } from "@/lib/system-config/variables";

import type { VariableText } from "./use-variable-text";

export type HistoryState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ok"; entries: SystemConfigHistoryEntry[] };

interface VariableHistorySheetProps {
  config: SystemConfig | null;
  state: HistoryState | undefined;
  text: VariableText;
  onRetry: () => void;
  onClose: () => void;
}

/** Changes of one variable, newest first: who, when, and the value before → after. */
export function VariableHistorySheet({ config, state, text, onRetry, onClose }: VariableHistorySheetProps) {
  const t = useTranslations("admin.configuration.variables.history");
  const format = useFormatter();

  return (
    <Sheet open={config !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent
        side="right"
        className="flex h-full flex-col gap-0 overflow-hidden bg-background p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        {config ? (
          <>
            <SheetHeader className="border-b px-6 py-5">
              <SheetTitle>{text.label(config)}</SheetTitle>
              <SheetDescription asChild>
                <code className="font-mono text-xs">{config.config_key}</code>
              </SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <p className="flex items-start gap-2 text-muted-foreground text-sm">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{text.effect(config, config.config_value)}</span>
              </p>
              <h3 className="font-medium text-sm">{t("title")}</h3>
              {!state || state.status === "loading" ? (
                <div className="space-y-3" aria-busy="true">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : state.status === "error" ? (
                <div role="alert" className="space-y-2 text-sm">
                  <p className="text-destructive">{t("error")}</p>
                  <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                    {t("retry")}
                  </Button>
                </div>
              ) : state.entries.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t("empty")}</p>
              ) : (
                <ul className="divide-y rounded-xl border">
                  {sortHistory(state.entries).map((entry) => (
                    <li key={`${entry.at}-${entry.after}`} className="space-y-1 px-4 py-3 text-sm">
                      <b className="font-medium">{entry.actor_name ?? t("someone")}</b>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <s className="text-muted-foreground">
                          {entry.before === null ? t("none") : text.showValue(config, entry.before)}
                        </s>
                        <ArrowRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
                        <span>{entry.after === null ? t("none") : text.showValue(config, entry.after)}</span>
                      </span>
                      <small className="block text-muted-foreground text-xs">
                        {format.dateTime(new Date(entry.at), {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </small>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
