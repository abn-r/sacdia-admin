"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { PRESSED_GROUP, PRESSED_ITEM } from "@/components/activities/activities-calendar";
import { SectionLogo, type BoardSection } from "@/components/activities/activity-row-parts";
import { ErrorState } from "@/components/shared/error-state";
import { UserAvatar } from "@/components/users/user-avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { isJoint, sectionsOf } from "@/lib/activities/board";
import { parseRoster } from "@/lib/activities/helpers";
import {
  groupRoster,
  initialDraft,
  rollIsDirty,
  rollPayloadIds,
  rollVisible,
  type RollFilter,
} from "@/lib/activities/roll";
import { formatDayLabel } from "@/lib/activities/view";
import { errorStateFromError } from "@/lib/api/error-state";
import { getAttendanceRoster, registerAttendance, type Activity, type AttendanceRosterMember } from "@/lib/api/activities";
import { localeToBcp47 } from "@/lib/format-locale";
import { cn } from "@/lib/utils";

export const rosterKey = (activityId: number) => ["activities", "attendance-roster", activityId] as const;

/**
 * People in two columns from a medium container width (an ancestor sets `@container`) (mockup roll and «Vinieron»):
 * row dividers, filled row by row so the order reads left to right.
 */
export const PEOPLE_GRID =
  "grid grid-cols-1 gap-x-4 @md:grid-cols-2 [&>li]:border-b [&>li]:border-border/70";

function useRollT() {
  return useTranslations("people.activities.roll");
}

/** Role held in that section (board roles, counselor), else the current class. */
export function useSecondary() {
  const tRoles = useTranslations("club_enrollments.roles");
  return (member: AttendanceRosterMember, sectionId: number): string => {
    const entry = member.sections.find((section) => section.club_section_id === sectionId);
    if (!entry) return "";
    const role = entry.role_name as Parameters<typeof tRoles>[0] | null;
    // Plain members have no label there, so they show their class.
    if (role && tRoles.has(role)) return tRoles(role);
    return entry.class_name ?? "";
  };
}

/** «¿Descartar los cambios de la lista?» (mockup `cancelRoll`). */
export function DiscardRollDialog({
  open,
  onOpenChange,
  onDiscard,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDiscard: () => void;
}) {
  const t = useRollT();
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("discardTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("discardText")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("discardKeep")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDiscard}>
            {t("discardConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function RollSkeleton() {
  return (
    <div className="space-y-2" aria-busy="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 py-1.5">
          <Skeleton className="size-4 rounded" />
          <Skeleton className="size-7 rounded-full" />
          <Skeleton className="h-4" style={{ width: `${[52, 40, 60, 46, 56, 38][index]}%` }} />
        </div>
      ))}
    </div>
  );
}

function RollRow({
  activity,
  member,
  sectionId,
  checked,
  sections,
  onToggle,
}: {
  activity: Activity;
  member: AttendanceRosterMember;
  sectionId: number;
  checked: boolean;
  sections: ReadonlyMap<number, BoardSection>;
  onToggle: (id: string, on: boolean) => void;
}) {
  const t = useRollT();
  const locale = useLocale();
  const secondary = useSecondary();
  const id = useId();
  const also = member.club_section_ids
    .filter((other) => other !== sectionId && sectionsOf(activity).includes(other))
    .map((other) => sections.get(other)?.name ?? "")
    .filter(Boolean);
  const list = new Intl.ListFormat(localeToBcp47(locale), { type: "conjunction" });
  const sub = [secondary(member, sectionId), also.length ? t("alsoIn", { sections: list.format(also) }) : ""]
    .filter(Boolean)
    .join(" · ");
  return (
    <li>
      <label
        htmlFor={id}
        className="flex cursor-pointer items-center gap-3 px-2 py-2 hover:bg-muted/60 has-[:focus-visible]:bg-muted/60"
      >
        {/* Mockup roll box: square, with a border that reads on white and on the hover tint. */}
        <Checkbox
          id={id}
          checked={checked}
          onCheckedChange={(value) => onToggle(member.user_id, value === true)}
          className="size-4.5 rounded-sm border-muted-foreground/60 bg-background"
        />
        <UserAvatar src={member.user_image} name={member.name} size={28} />
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="truncate text-sm font-medium">{member.name}</b>
          {sub ? <small className="truncate text-xs text-muted-foreground">{sub}</small> : null}
        </span>
        {member.rsvp ? (
          <span className={cn("shrink-0 text-xs", member.rsvp === "going" ? "text-success" : "text-muted-foreground")}>
            {member.rsvp === "going" ? t("rsvpGoing") : t("rsvpNotGoing")}
          </span>
        ) : null}
      </label>
    </li>
  );
}

/**
 * Take or correct the roll of one activity (mockup `rollHTML`): every
 * participating section, one save. Loads the roster only for who may take it.
 */
export function RollEditor({
  activity,
  sections,
  onClose,
  onSaved,
  onDirtyChange,
  autoFocus = true,
  scroll = true,
}: {
  activity: Activity;
  sections: ReadonlyMap<number, BoardSection>;
  onClose: () => void;
  onSaved: (activity: Activity) => void;
  onDirtyChange?: (dirty: boolean) => void;
  autoFocus?: boolean;
  /** Scroll the list inside (side sheet); the detail page lets the page scroll instead. */
  scroll?: boolean;
}) {
  const t = useRollT();
  const locale = useLocale();
  const roster = useQuery({
    queryKey: rosterKey(activity.activity_id),
    queryFn: async () => parseRoster(await getAttendanceRoster(activity.activity_id)),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const members = useMemo(() => roster.data ?? [], [roster.data]);
  const original = useMemo(() => initialDraft(members, activity.attendees), [members, activity.attendees]);
  const [draft, setDraft] = useState<Set<string> | null>(null);
  const [touched, setTouched] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RollFilter>("all");
  const [confirming, setConfirming] = useState(false);

  const marks = draft ?? original;
  const neverTaken = !Array.isArray(activity.attendees);
  const dirty = roster.isSuccess && rollIsDirty(marks, original, neverTaken, touched);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const save = useMutation({
    mutationFn: () =>
      registerAttendance(activity.activity_id, { user_ids: rollPayloadIds(marks, members, activity.attendees) }),
    onSuccess: () => {
      onDirtyChange?.(false);
      onSaved(activity);
    },
    onError: (error: unknown) => {
      toast.error(error instanceof Error && error.message ? error.message : t("saveError"));
    },
  });

  const update = (next: Set<string>) => {
    setDraft(next);
    setTouched(true);
  };
  const toggle = (id: string, on: boolean) => {
    const next = new Set(marks);
    if (on) next.add(id);
    else next.delete(id);
    update(next);
  };
  const matching = rollVisible(members, marks, query, "all", locale);
  const allOn = matching.length > 0 && matching.every((member) => marks.has(member.user_id));
  const toggleAll = () => {
    const next = new Set(marks);
    for (const member of matching) {
      if (allOn) next.delete(member.user_id);
      else next.add(member.user_id);
    }
    update(next);
  };
  const cancel = () => (dirty ? setConfirming(true) : onClose());

  const present = members.filter((member) => marks.has(member.user_id)).length;
  const counts: Record<RollFilter, number> = { all: members.length, missing: members.length - present, present };
  const visible = rollVisible(members, marks, query, filter, locale);
  const joint = isJoint(activity);

  let list: React.ReactNode;
  if (roster.isPending) list = <RollSkeleton />;
  else if (roster.isError) {
    const { kind, detail } = errorStateFromError(roster.error);
    list = (
      <ErrorState variant="inline" kind={kind} detail={detail} description={t("rosterError")} onRetry={() => void roster.refetch()} />
    );
  } else if (visible.length === 0) {
    list = (
      <p className="py-6 text-center text-sm text-muted-foreground">
        {members.length === 0
          ? t("emptyRoster")
          : query
            ? t("noMatch", { query })
            : filter === "present"
              ? t("nobodyPresent")
              : t("nobodyMissing")}
      </p>
    );
  } else {
    list = groupRoster(activity, visible).map((group) => {
      const section = sections.get(group.sectionId);
      return (
        <div key={group.sectionId} className="space-y-1">
          {joint ? (
            <div className="flex items-center gap-1.5 px-2 pt-2 text-xs font-semibold text-muted-foreground">
              <SectionLogo section={section} size={16} />
              {section?.name}
              <span className="font-normal tabular-nums">{group.members.length}</span>
            </div>
          ) : null}
          <ul className={PEOPLE_GRID}>
            {group.members.map((member) => (
              <RollRow
                key={member.user_id}
                activity={activity}
                member={member}
                sectionId={group.sectionId}
                checked={marks.has(member.user_id)}
                sections={sections}
                onToggle={toggle}
              />
            ))}
          </ul>
        </div>
      );
    });
  }

  const filterButton = (key: RollFilter, label: string) => (
    <button type="button" className={PRESSED_ITEM} aria-pressed={filter === key} onClick={() => setFilter(key)}>
      {label} <span className="tabular-nums">{counts[key]}</span>
    </button>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <b className="font-semibold">{t("title")}</b>
          <span className="text-sm text-muted-foreground tabular-nums" role="status" aria-live="polite">
            {t("count", { present, total: members.length })}
          </span>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={toggleAll} disabled={!roster.isSuccess || matching.length === 0}>
          {allOn ? t("unmarkAll") : t("markAll")}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="min-w-48 flex-1">
          <InputGroupAddon>
            <Search aria-hidden />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchLabel")}
            autoComplete="off"
            autoFocus={autoFocus}
          />
        </InputGroup>
        <div className={PRESSED_GROUP} role="group" aria-label={t("showLabel")}>
          {filterButton("all", t("filterAll"))}
          {filterButton("missing", t("filterMissing"))}
          {filterButton("present", t("filterPresent"))}
        </div>
      </div>
      <div className={cn("@container", scroll && "min-h-0 flex-1 overflow-y-auto")}>{list}</div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-3">
        <span className="mr-auto text-xs text-muted-foreground">{neverTaken ? t("hintFirst") : t("hintReplace")}</span>
        <Button type="button" variant="outline" onClick={cancel} disabled={save.isPending}>
          {t("cancel")}
        </Button>
        <Button type="button" onClick={() => save.mutate()} loading={save.isPending} disabled={!roster.isSuccess}>
          <Check aria-hidden />
          {t("save")}
        </Button>
      </div>
      <DiscardRollDialog open={confirming} onOpenChange={setConfirming} onDiscard={onClose} />
    </div>
  );
}

/** The roll in a side sheet, from the three views (mockup `openRoll`). */
export function RollSheet({
  activity,
  sections,
  onOpenChange,
  onSaved,
}: {
  activity: Activity | null;
  sections: ReadonlyMap<number, BoardSection>;
  onOpenChange: (open: boolean) => void;
  onSaved: (activity: Activity) => void;
}) {
  const t = useRollT();
  const tScreen = useTranslations("people.activities.screen");
  const locale = useLocale();
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const close = () => {
    setDirty(false);
    onOpenChange(false);
  };
  const where = activity
    ? isJoint(activity)
      ? tScreen("jointAll")
      : (sections.get(sectionsOf(activity)[0] ?? 0)?.name ?? "")
    : "";
  return (
    <>
      <Sheet
        open={activity !== null}
        onOpenChange={(open) => {
          if (open) return;
          if (dirty) setConfirming(true);
          else close();
        }}
      >
        <SheetContent className="data-[side=right]:w-full gap-0 data-[side=right]:sm:max-w-xl">
          {activity ? (
            <>
              <SheetHeader className="pr-12">
                <SheetTitle>{activity.name}</SheetTitle>
                <SheetDescription>
                  {t("sheetSub", {
                    day: formatDayLabel(activity.activity_date ?? "", locale),
                    time: activity.activity_time ?? "",
                    where,
                  })}
                </SheetDescription>
              </SheetHeader>
              <div className="flex min-h-0 flex-1 flex-col px-6 pb-6">
                <RollEditor
                  key={activity.activity_id}
                  activity={activity}
                  sections={sections}
                  onClose={close}
                  onSaved={(saved) => {
                    setDirty(false);
                    onSaved(saved);
                  }}
                  onDirtyChange={setDirty}
                />
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
      <DiscardRollDialog open={confirming} onOpenChange={setConfirming} onDiscard={close} />
    </>
  );
}
