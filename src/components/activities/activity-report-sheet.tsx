"use client";

import { AlertCircle, Trash2, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { SectionLogo, type BoardSection } from "@/components/activities/activity-row-parts";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { activityStatus, byDate, isJoint, rowsOfSection, sectionFigure } from "@/lib/activities/board";
import { shortDate } from "@/lib/activities/format";
import type { Period } from "@/lib/activities/period";
import type { Activity } from "@/lib/api/activities";

/**
 * «Así sale en el informe» (mockup `reportSheet`): one section, the current
 * period, the rows already loaded. The figure is that section's `present`,
 * which the backend computes with the periodic report's own function.
 */
export function ActivityReportSheet({
  section,
  clubName,
  period,
  periodText,
  rows,
  today,
  onOpenChange,
}: {
  section: BoardSection | null;
  clubName: string;
  period: Period;
  periodText: string;
  rows: Activity[];
  today: string;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("people.activities.report");
  const locale = useLocale();
  const acts = section ? rowsOfSection(rows, section.id).sort(byDate) : [];
  const statuses = acts.map((row) => activityStatus(row, today));
  const dashes = statuses.filter((status) => status !== "taken").length;
  const anyUpcoming = statuses.some((status) => status === "upcoming");
  const anyJoint = acts.some(isJoint);

  return (
    <Sheet open={section !== null} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:w-full gap-0 data-[side=right]:sm:max-w-xl">
        {section ? (
          <>
            <SheetHeader className="pr-12">
              <SheetTitle>{t("title")}</SheetTitle>
              <SheetDescription>{[section.name, clubName, periodText].join(" · ")}</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6">
              <div className="rounded-lg border bg-card">
                <div className="flex items-center gap-2.5 border-b px-4 py-3">
                  <SectionLogo section={section} size={28} />
                  <div className="flex flex-col">
                    <b className="font-semibold">{t("heading", { kind: period.kind })}</b>
                    <small className="text-xs text-muted-foreground">{t("registered", { count: acts.length })}</small>
                  </div>
                </div>
                {acts.length ? (
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-4 py-2 text-left font-medium">
                          {t("colDate")}
                        </th>
                        <th scope="col" className="px-2 py-2 text-left font-medium">
                          {t("colActivity")}
                        </th>
                        <th scope="col" className="px-4 py-2 text-right font-medium">
                          {t("colAttendees")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {acts.map((row, index) => {
                        const status = statuses[index];
                        const present = status === "taken" ? sectionFigure(row, section.id).present : null;
                        return (
                          <tr key={row.activity_id} className="border-t">
                            <td className="px-4 py-2 align-top tabular-nums whitespace-nowrap">
                              {shortDate(row.activity_date ?? "", locale)}
                            </td>
                            <td className="px-2 py-2 align-top">
                              <span className="inline-flex flex-wrap items-center gap-1.5">
                                {row.name}
                                {isJoint(row) ? (
                                  <span className="rounded-full bg-muted px-2 text-xs leading-5 text-muted-foreground">
                                    {t("jointTag")}
                                  </span>
                                ) : null}
                              </span>
                            </td>
                            <td
                              className={
                                present === null
                                  ? "px-4 py-2 text-right align-top text-muted-foreground"
                                  : "px-4 py-2 text-right align-top tabular-nums"
                              }
                            >
                              {present === null ? "—" : present}
                              {status === "upcoming" ? <span className="sr-only"> {t("srUpcoming")}</span> : null}
                              {status === "missing" ? <span className="sr-only"> {t("srMissing")}</span> : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <p className="px-4 py-6 text-sm text-muted-foreground">{t("none")}</p>
                )}
              </div>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {dashes ? (
                  <li className="flex gap-2">
                    <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>{t("noteDash", { count: dashes, upcoming: anyUpcoming ? "yes" : "no" })}</span>
                  </li>
                ) : null}
                {anyJoint ? (
                  <li className="flex gap-2">
                    <Users className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>{t("noteJoint", { section: section.name })}</span>
                  </li>
                ) : null}
                <li className="flex gap-2">
                  <Trash2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{t("noteDelete")}</span>
                </li>
              </ul>
            </div>
            <SheetFooter className="flex-row justify-end">
              <SheetClose asChild>
                <Button type="button" variant="outline" autoFocus>
                  {t("close")}
                </Button>
              </SheetClose>
            </SheetFooter>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
