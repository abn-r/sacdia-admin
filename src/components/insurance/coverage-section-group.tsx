"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Settings2 } from "lucide-react";

import { ClubTypeMark } from "@/components/insurance/club-type-mark";
import {
  PersonAvatar,
  personFolio,
  usePersonDetail,
  usePersonRoleLabel,
} from "@/components/insurance/coverage-person";
import {
  PersonStatusBadge,
  usePersonStatusLabel,
} from "@/components/insurance/person-status-badge";
import { InlineNotice } from "@/components/shared/inline-notice";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ClubInsuranceSection, InsurancePerson } from "@/lib/api/insurance-coverage";
import { formatMxn, unitCostNumber } from "@/lib/insurance/config";
import { figuresOf } from "@/lib/insurance/coverage";
import { cn } from "@/lib/utils";

const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

const HEAD = "h-auto min-h-9 px-3 py-1.5 text-xs font-medium text-muted-foreground";
const CELL = "px-3 py-2.5 align-middle text-sm";

/**
 * One section of the club: its line (logo, name, figures, price) and its
 * people. Foldable unless the page is filtering, when it shows what matches.
 */
export function CoverageSectionGroup({
  section,
  people,
  clubName,
  fieldName,
  yearLabel,
  filtering,
  open,
  onToggle,
  onOpenPerson,
  configHref,
}: {
  section: ClubInsuranceSection;
  /** People to show (already filtered and sorted). */
  people: InsurancePerson[];
  clubName: string;
  fieldName: string;
  yearLabel: string;
  filtering: boolean;
  open: boolean;
  onToggle: () => void;
  onOpenPerson: (person: InsurancePerson) => void;
  /** Where the viewer fixes this section's price, or null. */
  configHref: string | null;
}) {
  const t = useTranslations("insurance_coverage");
  const personRole = usePersonRoleLabel();
  const statusLabel = usePersonStatusLabel();
  const detail = usePersonDetail();
  const f = figuresOf(section.counts);
  const unit = unitCostNumber(section.cycle?.unit_cost ?? null);
  const hasPrice = section.cycle !== null;
  const panelId = `coverage-section-${section.club_section_id}`;
  const context = { clubName, hasPrice };

  const summary = filtering ? (
    <span>{t("group.matches", { count: people.length })}</span>
  ) : (
    <span>
      {t.rich("group.coveredOf", { covered: f.covered, total: f.total, b })}
      {f.uninsured ? ` · ${t("group.uninsured", { count: f.uninsured })}` : ""}
      {f.process ? ` · ${t("group.process", { count: f.process })}` : ""}
      {f.total > 0 && f.covered === f.total ? ` · ${t("group.allCovered")}` : ""}
    </span>
  );

  const heading = (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
        <span className="font-semibold text-foreground text-sm tracking-tight">
          <ClubTypeMark name={section.club_type_name} size={22} bold />
        </span>
        <span className="text-muted-foreground text-xs tabular-nums">{summary}</span>
      </span>
      <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
        {unit !== null ? (
          t.rich("group.price", { price: formatMxn(unit), b })
        ) : (
          <StatusBadge intent="warning" label={t("mark.noPrice")} size="sm" />
        )}
      </span>
    </>
  );

  return (
    <section
      id={panelId}
      data-testid={`coverage-section-${section.club_section_id}`}
      aria-label={section.club_type_name}
      className="scroll-mt-20 overflow-hidden rounded-xl bg-card shadow-card"
    >
      <h2 className="m-0">
        {filtering ? (
          <span className="flex min-h-12 items-center gap-3 px-4 py-2.5">{heading}</span>
        ) : (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`${panelId}-body`}
            onClick={onToggle}
            className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset motion-reduce:transition-none"
          >
            {open ? (
              <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            )}
            {heading}
          </button>
        )}
      </h2>

      {open ? (
        <div id={`${panelId}-body`} className="border-t">
          {!hasPrice ? (
            <div className="px-4 pt-3">
              <InlineNotice
                action={
                  configHref ? (
                    <Button asChild variant="outline" size="sm">
                      <Link href={configHref}>
                        <Settings2 aria-hidden />
                        {t("priceNotice.action")}
                      </Link>
                    </Button>
                  ) : undefined
                }
              >
                <p>
                  {t.rich("group.noPriceNotice", {
                    field: fieldName,
                    section: section.club_type_name,
                    year: yearLabel,
                    b,
                  })}
                </p>
                {configHref ? null : (
                  <p className="mt-1 text-muted-foreground">{t("group.noPriceWho")}</p>
                )}
              </InlineNotice>
            </div>
          ) : null}

          {section.people.length === 0 ? (
            <div className="px-4 py-5 text-sm">
              <p className="font-medium text-foreground">
                {t("group.emptyTitle", { section: section.club_type_name })}
              </p>
              <p className="text-muted-foreground">{t("group.emptyText")}</p>
            </div>
          ) : people.length === 0 ? null : (
            <>
              <div className="hidden md:block">
                {/* Fixed layout: the columns line up across the sections of the club. */}
                <Table
                  className="table-fixed"
                  aria-label={t("person.tableLabel", { section: section.club_type_name })}
                >
                  <TableHeader>
                    <TableRow>
                      <TableHead className={cn(HEAD, "w-[30%]")}>{t("person.colPerson")}</TableHead>
                      <TableHead className={cn(HEAD, "w-48")}>{t("person.colStatus")}</TableHead>
                      <TableHead className={HEAD}>{t("person.colDetail")}</TableHead>
                      <TableHead className={cn(HEAD, "w-32")}>{t("person.colFolio")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {people.map((person) => {
                      const d = detail(person, context);
                      const name = person.name ?? t("person.noName");
                      return (
                        <TableRow
                          key={person.user_id}
                          data-testid={`coverage-person-${person.user_id}`}
                          className="cursor-pointer"
                          onClick={() => onOpenPerson(person)}
                        >
                          <TableCell className={cn(CELL, "whitespace-normal")}>
                            <span className="flex items-center gap-2.5">
                              <PersonAvatar person={person} />
                              <span className="min-w-0">
                                <button
                                  type="button"
                                  aria-label={t("person.open", {
                                    name,
                                    status: statusLabel(person.status),
                                  })}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    onOpenPerson(person);
                                  }}
                                  className="block rounded-sm text-left font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                >
                                  {name}
                                </button>
                                <span className="block text-muted-foreground text-xs">
                                  {personRole(person)}
                                  {person.is_staff ? (
                                    <>
                                      {personRole(person) ? " · " : ""}
                                      <span className="font-medium text-foreground/80">
                                        {t("person.staff")}
                                      </span>
                                    </>
                                  ) : null}
                                </span>
                              </span>
                            </span>
                          </TableCell>
                          <TableCell className={cn(CELL, "whitespace-nowrap")}>
                            <PersonStatusBadge status={person.status} />
                          </TableCell>
                          <TableCell className={cn(CELL, "whitespace-normal")}>
                            <span className={cn("block", d.tone === "warning" && "font-medium text-warning")}>
                              {d.main}
                            </span>
                            {d.sub ? (
                              <span className="block text-muted-foreground text-xs">{d.sub}</span>
                            ) : null}
                          </TableCell>
                          <TableCell className={cn(CELL, "whitespace-nowrap tabular-nums text-muted-foreground")}>
                            {personFolio(person) ?? "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <ul
                aria-label={t("person.tableLabel", { section: section.club_type_name })}
                className="divide-y md:hidden"
              >
                {people.map((person) => {
                  const d = detail(person, context);
                  const name = person.name ?? t("person.noName");
                  return (
                    <li key={person.user_id}>
                      <button
                        type="button"
                        aria-label={t("person.open", { name, status: statusLabel(person.status) })}
                        onClick={() => onOpenPerson(person)}
                        className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                      >
                        <PersonAvatar person={person} />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-medium text-foreground text-sm">{name}</span>
                          <span
                            className={cn(
                              "truncate text-muted-foreground text-xs",
                              d.tone === "warning" && "text-warning",
                            )}
                          >
                            {d.main}
                          </span>
                        </span>
                        <PersonStatusBadge status={person.status} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
