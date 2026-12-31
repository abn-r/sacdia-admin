"use client";

import { useId, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { MoreHorizontal, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { ClubTypeSegmented } from "@/components/annual-rankings/club-type-segmented";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { readRecalculateOutcome } from "@/lib/annual-folders/recalculate-result";
import { recalculateRankings } from "@/lib/api/annual-folders";

export type ProgressFiltersBarProps = {
  clubTypes: { id: number; name: string }[];
  years: { id: number; name: string; active: boolean }[];
  clubTypeId: number;
  yearId: number;
  /** `recalculate` capability of the screen (admin only). */
  canRecalculate: boolean;
};

/**
 * Filters that stay while moving between levels and tabs: club type and year.
 * They live in the URL, so every block reloads on the server with them.
 */
export function ProgressFiltersBar({ clubTypes, years, clubTypeId, yearId, canRecalculate }: ProgressFiltersBarProps) {
  const t = useTranslations("evaluation.progress.annual");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const yearLabelId = useId();
  const typeLabelId = useId();
  const [pending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const yearName = years.find((year) => year.id === yearId)?.name ?? "";

  function update(key: "club_type_id" | "year_id", value: number) {
    const next = new URLSearchParams(searchParams?.toString() ?? "");
    next.set(key, String(value));
    next.delete("page");
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  async function recalculate() {
    let raw: unknown;
    try {
      raw = await recalculateRankings(yearId);
    } catch (error) {
      throw new Error(error instanceof Error && error.message ? error.message : t("recalc.failed"));
    }
    const outcome = readRecalculateOutcome(raw);
    if (outcome.kind === "queued") toast.success(t("recalc.queued"));
    else if (outcome.kind === "skipped") toast.info(t("recalc.skipped"));
    else if (outcome.kind === "updated") toast.success(t("recalc.updated", { count: outcome.count }));
    else toast.success(t("recalc.done"));
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-4" aria-busy={pending}>
      {clubTypes.length > 1 ? (
        <div className="w-full min-w-0 space-y-1.5 sm:w-auto sm:max-w-full">
          <p id={typeLabelId} className="text-sm text-muted-foreground">
            {t("filters.clubType")}
          </p>
          <ClubTypeSegmented
            labelledBy={typeLabelId}
            options={clubTypes.map((type) => ({ value: type.id, label: type.name }))}
            value={clubTypeId}
            onChange={(value) => update("club_type_id", value)}
          />
        </div>
      ) : null}
      <div className="space-y-1.5">
        <Label id={yearLabelId} className="font-normal text-muted-foreground">
          {t("filters.year")}
        </Label>
        <Select value={String(yearId)} onValueChange={(value) => update("year_id", Number(value))}>
          <SelectTrigger aria-labelledby={yearLabelId} className="min-w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((year) => (
              <SelectItem key={year.id} value={String(year.id)}>
                {year.active ? t("filters.yearCurrent", { year: year.name }) : year.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {canRecalculate ? (
        <div className="ml-auto">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="max-sm:h-10">
                <MoreHorizontal aria-hidden />
                {t("filters.moreActions")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setConfirmOpen(true)}>
                <RefreshCw aria-hidden />
                {t("filters.recalculate")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title={t("recalc.title", { year: yearName })}
            description={t("recalc.description", { year: yearName })}
            confirmLabel={t("recalc.confirm")}
            onConfirm={recalculate}
          />
        </div>
      ) : null}
    </div>
  );
}
