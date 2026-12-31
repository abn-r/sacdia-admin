"use client";

import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";

import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { useCoordinationField } from "@/components/coordination/coordination-context";
import {
  AssignmentStatusChip,
  useCoordinationDates,
  useSinceText,
} from "@/components/coordination/coordination-ui";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { CoordinationAssignment } from "@/lib/api/coordination";
import {
  assignmentLabel,
  clubTypeName,
  clubsOf,
  coordinators,
  districtName,
  personName,
  sectionsOfSlot,
  sectionsSeen,
  slotOf,
} from "@/lib/coordination/coverage";
import { useRoleLabel } from "@/lib/auth/role-labels";

function AssignmentBlock({ assignment }: { assignment: CoordinationAssignment }) {
  const t = useTranslations("coordination.person");
  const { coverage, manage, actions } = useCoordinationField();
  const since = useSinceText();
  const { long } = useCoordinationDates();
  const scheduled = assignment.status === "scheduled";
  const slot = slotOf(assignment);
  const count = scheduled ? (slot ? sectionsOfSlot(coverage, slot).length : 0) : assignment.sections_count;

  return (
    <div className="space-y-1.5 rounded-lg border px-3.5 py-3" data-testid={`coordination-person-scope-${assignment.assignment_id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-foreground text-sm">
          {assignmentLabel(coverage, assignment, t("general"))}
        </span>
        <AssignmentStatusChip assignment={assignment} today={coverage.today} />
      </div>
      <p className="text-muted-foreground text-xs">
        {t(scheduled ? "willSee" : "sees", { dates: since(assignment), count })}
      </p>
      {assignment.created_by ? (
        <p className="text-muted-foreground text-xs">
          {assignment.created_at
            ? t("createdBy", { name: personName(assignment.created_by), date: long(assignment.created_at) })
            : t("createdByNoDate", { name: personName(assignment.created_by) })}
        </p>
      ) : null}
      {manage ? (
        <div className="flex flex-wrap gap-1 pt-1">
          <Button type="button" variant="ghost" size="sm" onClick={() => actions.replace(assignment)}>
            {t("replace")}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => actions.editDates(assignment)}>
            {t("editDates")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => actions.terminate(assignment)}
          >
            {t(scheduled ? "withdraw" : "terminate")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Who a person is in this field: scopes in force, sections seen today, previous scopes, actions. */
export function CoordinationPersonSheet({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const t = useTranslations("coordination.person");
  const { coverage, manage, actions } = useCoordinationField();
  const { long } = useCoordinationDates();
  const roleLabel = useRoleLabel();

  const row = userId ? coordinators(coverage).find((r) => r.user.user_id === userId) : undefined;
  const loose = userId ? coverage.unassigned.find((p) => p.user_id === userId) : undefined;
  const user = row?.user ?? loose ?? null;
  const holding = row?.holding ?? [];
  const ended = row?.ended ?? [];
  const seen = sectionsSeen(coverage, holding);
  const clubs = clubsOf(seen);
  const general = t("general");
  const sub = [user?.email, loose ? roleLabel(loose.role_name) : null].filter(Boolean).join(" · ");

  return (
    <Sheet open={Boolean(userId && user)} onOpenChange={(next) => (next ? undefined : onClose())}>
      <SheetContent side="right" className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b p-5 pr-14">
          <SheetTitle className="font-semibold text-base tracking-tight">{user ? personName(user) : ""}</SheetTitle>
          {sub ? <SheetDescription>{sub}</SheetDescription> : null}
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5">
          <section className="space-y-2">
            <h3 className="font-semibold text-foreground text-sm">{t("coordinates")}</h3>
            {holding.length > 0 ? (
              <div className="space-y-2">
                {holding.map((assignment) => (
                  <AssignmentBlock key={assignment.assignment_id} assignment={assignment} />
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">{t("noneCurrent", { name: coverage.local_field.name })}</p>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="flex items-baseline gap-2 font-semibold text-foreground text-sm">
              {t("seesToday")}
              <span className="font-normal text-muted-foreground tabular-nums">{seen.length}</span>
            </h3>
            {clubs.length > 0 ? (
              <ul className="divide-y rounded-lg border">
                {clubs.map((club) => (
                  <li key={club.club_id} className="flex items-center gap-3 px-3.5 py-2 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-foreground">{club.club_name}</span>
                      <span className="block truncate text-muted-foreground text-xs">
                        {districtName(coverage, club.district_id)}
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      {club.sections.map((section) => {
                        const name = clubTypeName(coverage, section.club_type_id);
                        return (
                          <span key={section.club_section_id} title={name} className="inline-flex">
                            <ClubTypeLogo name={name} height={18} />
                            <span className="sr-only">{name}</span>
                          </span>
                        );
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">{holding.length > 0 ? t("notYet") : t("none")}</p>
            )}
          </section>

          {ended.length > 0 ? (
            <section className="space-y-2">
              <h3 className="font-semibold text-foreground text-sm">{t("previous")}</h3>
              <ul className="space-y-1.5">
                {ended.map((assignment) => (
                  <li key={assignment.assignment_id} className="flex flex-wrap justify-between gap-2 text-sm">
                    <span className="text-foreground">{assignmentLabel(coverage, assignment, general)}</span>
                    <span className="text-muted-foreground text-xs tabular-nums">
                      {t("previousRange", {
                        start: long(assignment.start_date),
                        end: assignment.end_date ? long(assignment.end_date) : t("noEnd"),
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3">
          {manage && user ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => actions.assign({ person: loose ?? user })}
            >
              <Plus aria-hidden />
              {t("addScope")}
            </Button>
          ) : null}
          <Button type="button" variant="outline" onClick={onClose}>
            {t("close")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
