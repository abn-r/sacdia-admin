"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, Info, Plus, UserPlus } from "lucide-react";

import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { useCoordinationField } from "@/components/coordination/coordination-context";
import {
  AssignmentStatusChip,
  COVERAGE_ICON,
  CoverageChip,
  GroupSection,
  MiniCoverage,
  MobileLabel,
  Nobody,
  PersonCell,
  RT,
  ZoneStatusChip,
  useSinceText,
} from "@/components/coordination/coordination-ui";
import { RowActions, RowActionsHead, type RowAction } from "@/components/shared/row-actions";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CoordinationAssignment, CoordinationSection } from "@/lib/api/coordination";
import {
  activeZones,
  clubsOf,
  countCoverage,
  COVERAGE_KEY,
  districtName,
  freeDistricts,
  inactiveZones,
  personName,
  zoneView,
  type ZoneSlotRow,
  type ZoneView,
} from "@/lib/coordination/coverage";
import { cn } from "@/lib/utils";

const HEAD = "h-auto min-h-9 px-3 py-1.5 text-xs font-medium text-muted-foreground first:pl-4 last:pr-4";
const CELL = "px-3 py-2.5 align-middle text-sm first:pl-4 last:pr-4";
const DISCLOSURE =
  "group inline-flex items-center gap-1.5 rounded-sm font-medium text-primary text-sm outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Menu items of one assignment (only what the viewer may do). */
export function useAssignmentActions() {
  const t = useTranslations("coordination.assignmentActions");
  const { manage, actions } = useCoordinationField();
  return (assignment: CoordinationAssignment): RowAction[] => {
    if (!manage || assignment.status === "ended") return [];
    return [
      { label: t("replace"), onSelect: () => actions.replace(assignment) },
      { label: t("editDates"), onSelect: () => actions.editDates(assignment) },
      {
        label: t(assignment.status === "scheduled" ? "withdraw" : "terminate"),
        onSelect: () => actions.terminate(assignment),
        destructive: true,
      },
    ];
  };
}

/** One coverage cell of a section: the state's icon + who covers it. */
function SectionCell({ section }: { section: CoordinationSection | undefined }) {
  const t = useTranslations("coordination");
  const { coverage } = useCoordinationField();
  if (!section) {
    return (
      <span className="text-muted-foreground" aria-label={t("zone.noSection")}>
        —
      </span>
    );
  }
  const key = COVERAGE_KEY[section.coverage];
  const Icon = COVERAGE_ICON[key];
  let who = t(`coverage.${key}`);
  if (key === "with") {
    const holder = coverage.assignments.find((a) => a.assignment_id === section.covered_by[0]);
    if (holder) {
      who = holder.assignment_type === "SECTION" ? t("zone.ownSuffix", { name: personName(holder.user) }) : personName(holder.user);
    }
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm" data-coverage={key}>
      <Icon
        aria-hidden
        className={cn("size-3.5 shrink-0", key === "with" ? "text-success" : key === "onlyAll" ? "text-info" : "text-warning")}
      />
      <span className={cn(key === "with" ? "text-foreground" : "text-muted-foreground")}>{who}</span>
    </span>
  );
}

/** Clubs × club types for a list of sections (zone or free district). */
function ClubsTable({ sections, caption }: { sections: CoordinationSection[]; caption: string }) {
  const t = useTranslations("coordination.zone");
  const { coverage } = useCoordinationField();
  const clubs = clubsOf(sections);
  return (
    <Table className={RT.table}>
      <caption className="sr-only">{caption}</caption>
      <TableHeader className={RT.header}>
        <TableRow className="hover:bg-transparent">
          <TableHead className={HEAD}>{t("colClub")}</TableHead>
          <TableHead className={cn(HEAD, "hidden md:table-cell")}>{t("colDistrict")}</TableHead>
          {coverage.club_types.map((type) => (
            <TableHead key={type.club_type_id} className={HEAD}>
              {type.name}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody className={RT.body}>
        {clubs.map((club) => (
          <TableRow key={club.club_id} className={RT.row}>
            <TableHead scope="row" className={cn(CELL, RT.main, "h-auto font-medium text-foreground")}>
              {club.club_name}
            </TableHead>
            <TableCell className={cn(CELL, RT.sub, "hidden text-muted-foreground md:table-cell")}>
              {districtName(coverage, club.district_id)}
            </TableCell>
            {coverage.club_types.map((type) => (
              <TableCell key={type.club_type_id} className={cn(CELL, RT.sub, "max-sm:basis-full")}>
                <MobileLabel>{type.name}</MobileLabel>
                <SectionCell section={club.sections.find((s) => s.club_type_id === type.club_type_id)} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function SlotRow({ row, zoneActive }: { row: ZoneSlotRow; zoneActive: boolean }) {
  const t = useTranslations("coordination.zone");
  const { coverage, manage, actions } = useCoordinationField();
  const since = useSinceText();
  const menu = useAssignmentActions();
  const holder = row.holder;
  const empty = row.sections.length === 0 && !holder;

  let who;
  if (holder) {
    who = (
      <PersonCell
        person={holder.user}
        sub={since(holder)}
        onOpen={() => actions.openPerson(holder.user.user_id)}
      />
    );
  } else if (manage && zoneActive) {
    who = (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="border-dashed text-muted-foreground max-sm:h-10 max-sm:w-full"
        onClick={() => actions.assign({ slot: row.slot })}
      >
        <UserPlus aria-hidden />
        {t("slotAssign")}
      </Button>
    );
  } else {
    who = <Nobody />;
  }

  let state = null;
  if (holder) state = <AssignmentStatusChip assignment={holder} today={coverage.today} />;
  else if (row.sections.length > 0) {
    state = <CoverageChip coverage={row.counts.none > 0 ? "none" : row.counts.onlyAll > 0 ? "onlyAll" : "with"} />;
  }

  return (
    <TableRow
      className={cn(RT.row, "max-sm:gap-y-2", empty && "text-muted-foreground")}
      data-testid={`coordination-slot-${row.clubTypeId}`}
    >
      <TableHead scope="row" className={cn(CELL, RT.main, "h-auto font-medium text-foreground")}>
        <span className="inline-flex items-center gap-2 max-sm:min-h-8">
          <ClubTypeLogo name={row.clubTypeName} height={20} />
          {row.clubTypeName}
        </span>
      </TableHead>
      <TableCell className={cn(CELL, RT.wide, "whitespace-normal")}>{who}</TableCell>
      <TableCell className={cn(CELL, RT.sub, "text-right tabular-nums")}>
        <MobileLabel>{t("colSections")}</MobileLabel>
        {row.sections.length}
      </TableCell>
      <TableCell className={cn(CELL, RT.sub, "max-sm:empty:hidden")}>{state}</TableCell>
      <TableCell className={cn(CELL, RT.end, "w-12 max-sm:empty:hidden")}>
        {holder ? <RowActions label={personName(holder.user)} actions={menu(holder)} /> : null}
      </TableCell>
    </TableRow>
  );
}

function ZoneGroup({ view }: { view: ZoneView }) {
  const t = useTranslations("coordination.zone");
  const { manage, actions } = useCoordinationField();
  const [open, setOpen] = useState(false);
  const { zone, districts, sections } = view;
  const clubs = clubsOf(sections).length;
  const headingId = `coordination-zone-${zone.zone_id}`;

  return (
    <section
      aria-labelledby={headingId}
      className="overflow-hidden rounded-xl bg-card shadow-card"
      data-testid={`coordination-zone-${zone.zone_id}`}
    >
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2 border-b px-4 py-3">
        <div className="min-w-0 flex-1 basis-56 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={headingId} className="font-semibold text-base text-foreground tracking-tight">
              {zone.name}
            </h2>
            <ZoneStatusChip active={zone.active} />
          </div>
          <p className="text-muted-foreground text-sm">
            {districts.length > 0 ? districts.map((d) => d.name).join(" · ") : t("noDistricts")}
            {" · "}
            <span className="tabular-nums">{t("counts", { clubs, sections: sections.length })}</span>
          </p>
        </div>
        {sections.length > 0 ? <MiniCoverage counts={view.counts} className="order-last w-56 max-w-full pt-1 max-sm:w-full max-sm:[&>:first-child]:max-w-none sm:order-none" /> : null}
        {manage ? (
          <RowActions
            label={zone.name}
            actions={[
              { label: t("changeDistricts"), onSelect: () => actions.zoneDistricts(zone) },
              { label: t("rename"), onSelect: () => actions.renameZone(zone) },
              { label: t("deactivate"), onSelect: () => actions.toggleZone(zone), destructive: true },
            ]}
          />
        ) : null}
      </div>

      {districts.length === 0 ? (
        <p className="flex items-start gap-2 border-b px-4 py-3 text-muted-foreground text-sm">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {t("emptyDistricts", { name: zone.name })}
            {manage ? (
              <>
                {" "}
                <button type="button" className={DISCLOSURE} onClick={() => actions.zoneDistricts(zone)}>
                  {t("addDistricts")}
                </button>
              </>
            ) : null}
          </span>
        </p>
      ) : null}

      <Table className={RT.table}>
        <caption className="sr-only">{t("tableCaption", { name: zone.name })}</caption>
        <TableHeader className={RT.header}>
          <TableRow className="hover:bg-transparent">
            <TableHead className={HEAD}>{t("colType")}</TableHead>
            <TableHead className={HEAD}>{t("colCoordinates")}</TableHead>
            <TableHead className={cn(HEAD, "text-right")}>{t("colSections")}</TableHead>
            <TableHead className={HEAD}>{t("colStatus")}</TableHead>
            <RowActionsHead className={HEAD} />
          </TableRow>
        </TableHeader>
        <TableBody className={RT.body}>
          {view.slots.map((row) => (
            <SlotRow key={row.clubTypeId} row={row} zoneActive={zone.active} />
          ))}
        </TableBody>
      </Table>

      {sections.length > 0 ? (
        <Collapsible open={open} onOpenChange={setOpen}>
          <div className="px-4 py-3">
            <CollapsibleTrigger className={DISCLOSURE}>
              {t("showClubs", { clubs, sections: sections.length })}
              <ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent className="border-t">
            <ClubsTable sections={sections} caption={t("clubsCaption", { name: zone.name })} />
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </section>
  );
}

export function CoordinationZoneGroups() {
  const { coverage } = useCoordinationField();
  const zones = activeZones(coverage);
  if (zones.length === 0) return null;
  return (
    <div className="space-y-4">
      {zones.map((zone) => (
        <ZoneGroup key={zone.zone_id} view={zoneView(coverage, zone)} />
      ))}
    </div>
  );
}

function FreeDistrict({ districtId }: { districtId: number }) {
  const t = useTranslations("coordination");
  const { coverage, manage, actions } = useCoordinationField();
  const [open, setOpen] = useState(false);
  const district = coverage.districts.find((d) => d.district_id === districtId)!;
  const sections = coverage.sections.filter((s) => s.district_id === districtId);
  const counts = countCoverage(sections);
  const clubs = clubsOf(sections).length;

  return (
    <div className="border-b last:border-b-0" data-testid={`coordination-free-${districtId}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-foreground text-sm">{district.name}</span>
          <span className="block text-muted-foreground text-xs tabular-nums">
            {t("zone.counts", { clubs, sections: sections.length })}
          </span>
        </span>
        <span className="flex flex-wrap gap-1">
          {counts.with > 0 ? <CoverageChip coverage="with" label={t("groups.chipWith", { count: counts.with })} /> : null}
          {counts.onlyAll > 0 ? (
            <CoverageChip coverage="onlyAll" label={t("groups.chipOnlyAll", { count: counts.onlyAll })} />
          ) : null}
          {counts.none > 0 ? <CoverageChip coverage="none" label={t("groups.chipNone", { count: counts.none })} /> : null}
        </span>
        {manage ? (
          <Button type="button" variant="outline" size="sm" className="max-sm:w-full" onClick={() => actions.addToZone(district)}>
            {t("groups.addToZone")}
          </Button>
        ) : null}
      </div>
      {sections.length > 0 ? (
        <Collapsible open={open} onOpenChange={setOpen}>
          <div className="px-4 pb-3">
            <CollapsibleTrigger className={DISCLOSURE}>
              {t("zone.showClubsOnly", { clubs })}
              <ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent className="border-t">
            <ClubsTable sections={sections} caption={t("zone.clubsCaption", { name: district.name })} />
          </CollapsibleContent>
        </Collapsible>
      ) : null}
    </div>
  );
}

export const FREE_GROUP_ID = "coordination-sin-zona";

/** Above this many free districts without clubs, they fold behind «Ver N distritos sin clubes». */
const EMPTY_DISTRICTS_INLINE = 5;

function FreeGroup() {
  const t = useTranslations("coordination.groups");
  const { coverage } = useCoordinationField();
  const [showEmpty, setShowEmpty] = useState(false);
  const free = freeDistricts(coverage);
  const clubsIn = (districtId: number) =>
    clubsOf(coverage.sections.filter((s) => s.district_id === districtId)).length;
  // Districts with clubs first (they are the gaps); empty ones keep their order after them.
  const withClubs = free.filter((d) => clubsIn(d.district_id) > 0);
  const empty = free.filter((d) => clubsIn(d.district_id) === 0);
  const fold = empty.length > EMPTY_DISTRICTS_INLINE;
  const row = (districtId: number) => <FreeDistrict key={districtId} districtId={districtId} />;

  return (
    <GroupSection id={FREE_GROUP_ID} title={t("free")} meta={t("freeCount", { count: free.length })}>
      {free.length === 0 ? (
        <p className="px-4 py-3 text-muted-foreground text-sm">{t("freeEmpty")}</p>
      ) : (
        <>
          {withClubs.map((d) => row(d.district_id))}
          {fold ? (
            <Collapsible open={showEmpty} onOpenChange={setShowEmpty}>
              <div className={cn("px-4 py-3", withClubs.length > 0 && "border-t")}>
                <CollapsibleTrigger className={DISCLOSURE}>
                  {t("showEmptyDistricts", { count: empty.length })}
                  <ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent className="border-t">{empty.map((d) => row(d.district_id))}</CollapsibleContent>
            </Collapsible>
          ) : (
            empty.map((d) => row(d.district_id))
          )}
        </>
      )}
    </GroupSection>
  );
}

function OwnGroup() {
  const t = useTranslations("coordination.groups");
  const { coverage, manage, actions } = useCoordinationField();
  const since = useSinceText();
  const menu = useAssignmentActions();
  const own = coverage.assignments.filter((a) => a.assignment_type === "SECTION" && a.status !== "ended");

  return (
    <GroupSection id="coordination-own" title={t("own")} meta={t("ownCount", { count: own.length })}>
      {own.length > 0 ? (
        <ul>
          {own.map((assignment) => {
            const section = coverage.sections.find((s) => s.club_section_id === assignment.club_section_id);
            const typeName = assignment.club_section?.club_type_name ?? "";
            const clubName = assignment.club_section?.club_name ?? section?.club_name ?? "";
            const district = section ? districtName(coverage, section.district_id) : "";
            return (
              <li
                key={assignment.assignment_id}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] items-center gap-x-4 border-b px-4 py-3 last:border-b-0 max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:gap-y-2"
              >
                <span className="flex min-w-0 items-center gap-2.5 max-sm:order-1">
                  <ClubTypeLogo name={typeName} height={22} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-foreground text-sm">{clubName}</span>
                    <span className="block truncate text-muted-foreground text-xs">
                      {[typeName, district].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </span>
                <span className="min-w-0 max-sm:order-3">
                  <PersonCell
                    person={assignment.user}
                    sub={since(assignment)}
                    size="sm"
                    onOpen={() => actions.openPerson(assignment.user.user_id)}
                  />
                </span>
                <span className="justify-self-start max-sm:order-4 max-sm:justify-self-end">
                  <AssignmentStatusChip assignment={assignment} today={coverage.today} />
                </span>
                {/* Wrapper keeps the grid cells stable when there is no menu (read-only). */}
                <span className="min-w-8 justify-self-end max-sm:order-2">
                  <RowActions label={personName(assignment.user)} actions={menu(assignment)} />
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border-b px-4 py-3 text-muted-foreground text-sm last:border-b-0">{t("ownEmpty")}</p>
      )}
      {manage ? (
        <div className="px-2 py-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => actions.assign({ kind: "SECTION" })}>
            <Plus aria-hidden />
            {t("assignSection")}
          </Button>
        </div>
      ) : null}
    </GroupSection>
  );
}

function InactiveGroup() {
  const t = useTranslations("coordination.groups");
  const { coverage, manage, actions } = useCoordinationField();
  const zones = inactiveZones(coverage);
  if (zones.length === 0) return null;
  return (
    <GroupSection id="coordination-inactive" title={t("inactive")} meta={t("inactiveCount", { count: zones.length })}>
      <ul>
        {zones.map((zone) => {
          const held = coverage.assignments.filter((a) => a.zone_id === zone.zone_id && a.status !== "ended").length;
          return (
            <li key={zone.zone_id} className="flex flex-wrap items-center gap-3 border-b px-4 py-3 last:border-b-0">
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground text-sm">{zone.name}</span>
                <span className="block text-muted-foreground text-xs">
                  {held > 0 ? t("inactiveHeld", { count: held }) : t("inactiveNone")}
                </span>
              </span>
              <ZoneStatusChip active={false} />
              {manage ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => actions.toggleZone(zone)}>
                  {t("activate")}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </GroupSection>
  );
}

/** «Sin zona» on the left; own sections and inactive zones on the right. */
export function CoordinationEndGroups() {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <FreeGroup />
      <div className="min-w-0 space-y-6">
        <OwnGroup />
        <InactiveGroup />
      </div>
    </div>
  );
}
