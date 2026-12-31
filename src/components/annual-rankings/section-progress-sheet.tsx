"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { ProgressBar } from "@/components/annual-rankings/progress-bar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { SectionRankingItem } from "@/lib/api/section-rankings";
import { sectionScoreState } from "@/lib/annual-rankings/progress-scope";
import { useFormatDate, useFormatNumber } from "@/lib/format-locale";

export type SectionProgressSheetProps = {
  item: SectionRankingItem | null;
  onOpenChange: (open: boolean) => void;
  clubTypeName: string;
  yearName: string;
  /** Club page of the section; `null` hides «Ver el club». */
  clubHref: string | null;
};

/**
 * One section of the Secciones tab: its average, the three components that
 * make it and its facts. Never the members' scores.
 */
export function SectionProgressSheet({ item, onOpenChange, clubTypeName, yearName, clubHref }: SectionProgressSheetProps) {
  const t = useTranslations("evaluation.progress.annual.sheet");
  const tState = useTranslations("evaluation.progress.annual.sectionState");
  const formatNumber = useFormatNumber();
  const formatDate = useFormatDate();
  const pct = item?.composite_score_pct ?? null;
  const name = item?.club_name ?? item?.section_name ?? "";
  const components = item?.composition
    ? [
        { key: "classes", label: t("classes"), value: item.composition.class_pct },
        { key: "investiture", label: t("investiture"), value: item.composition.investiture_pct },
        { key: "camporees", label: t("camporees"), value: item.composition.camporee_pct },
      ]
    : null;

  return (
    <Sheet open={item !== null} onOpenChange={onOpenChange}>
      <SheetContent className="flex data-[side=right]:w-full flex-col gap-0 data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>{name}</SheetTitle>
          <SheetDescription>
            {[clubTypeName, item?.local_field_name, yearName].filter(Boolean).join(" · ")}
          </SheetDescription>
        </SheetHeader>
        {item ? (
          <div className="flex-1 space-y-6 overflow-y-auto p-4">
            <div className="space-y-2">
              <p className="flex items-baseline gap-2">
                <span className="text-3xl font-semibold tracking-tight tabular-nums">
                  {pct === null ? "—" : `${formatNumber(pct, { maximumFractionDigits: 0 })} %`}
                </span>
                <span className="text-sm text-muted-foreground">
                  {pct === null ? tState(sectionScoreState(item) === "noMembers" ? "noMembers" : "notCalculated") : t("leadText")}
                </span>
              </p>
              {pct !== null ? (
                <ProgressBar value={pct} tone={pct < 50 ? "gap" : "default"} label={t("leadLabel", { pct: formatNumber(pct, { maximumFractionDigits: 0 }) })} />
              ) : null}
            </div>
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">{t("byComponent")}</h3>
              {components ? (
                <ul className="space-y-3">
                  {components.map((component) => (
                    <li key={component.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span>{component.label}</span>
                        <span className="font-medium tabular-nums">
                          {component.value === null ? "—" : `${formatNumber(component.value, { maximumFractionDigits: 0 })} %`}
                        </span>
                      </div>
                      {component.value !== null ? (
                        <ProgressBar
                          value={component.value}
                          label={t("componentLabel", {
                            component: component.label,
                            pct: formatNumber(component.value, { maximumFractionDigits: 0 }),
                          })}
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">{t("noComposition")}</p>
              )}
            </section>
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">{t("data")}</h3>
              <dl className="divide-y text-sm">
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-muted-foreground">{t("activeMembers")}</dt>
                  <dd className="tabular-nums">{formatNumber(item.active_enrollment_count)}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-muted-foreground">{t("year")}</dt>
                  <dd>{yearName}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-muted-foreground">{t("calculated")}</dt>
                  <dd>{item.composite_calculated_at ? formatDate(item.composite_calculated_at) : "—"}</dd>
                </div>
              </dl>
            </section>
            <p className="text-sm text-muted-foreground">{t("note")}</p>
          </div>
        ) : null}
        {clubHref ? (
          <SheetFooter className="border-t">
            <Button asChild variant="outline">
              <Link href={clubHref}>{t("viewClub")}</Link>
            </Button>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
