"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UserAvatar } from "@/components/users/user-avatar";
import { useDetailAction } from "@/components/clubs/detail/use-detail-action";
import {
  REGISTERED_SEARCH_MIN,
  useRegisteredPeople,
  type RegisteredPerson,
} from "@/components/clubs/detail/use-registered-people";
import { getAssignableRoles } from "@/lib/api/clubs";
import {
  assignClassCounselorAction,
  assignClubRoleAction,
} from "@/lib/clubs/detail-actions";
import {
  eligibilityForRole,
  mapWithConcurrency,
  type MemberEligibility,
} from "@/lib/clubs/detail-eligibility";
import type { PositionKey } from "@/lib/clubs/detail-positions";
import { foldForSearch, type PositionCandidate } from "@/lib/clubs/detail-members";
import { cn } from "@/lib/utils";
import { todayInDisplayZone } from "@/lib/format-locale";

const ELIGIBILITY_CONCURRENCY = 5;
const GM_SECTION_CODE = "CLUB_ROLE_MEMBER_REQUIRES_GUIDE_MAJOR_SECTION";

export interface AssignPositionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clubId: number;
  sectionId: number;
  sectionName: string;
  positionKey: PositionKey;
  positionLabel: string;
  /** Catalog role of the position. A counselor also gets a class assignment. */
  roleId: string | null;
  yearId: number;
  yearLabel: string | null;
  /** Section members and the Guías Mayores of the club's other sections. */
  members: PositionCandidate[];
  /** People who already hold this position (not offered again). */
  excludeUserIds: string[];
  classes: Array<{ class_id: number; name: string }>;
  /** Also offers registered people outside the section (the first director). */
  searchRegistered?: boolean;
}

type EligibilityState = { key: string; byUser: Record<string, MemberEligibility> };

type Person = {
  user_id: string;
  name: string;
  picture_url: string | null;
  detail: string | null;
  /** Reason known before asking the server; null when there is none. */
  blockedReason: string | null;
};

export function AssignPositionDialog({
  open,
  onOpenChange,
  clubId,
  sectionId,
  sectionName,
  positionKey,
  positionLabel,
  roleId,
  yearId,
  yearLabel,
  members,
  excludeUserIds,
  classes,
  searchRegistered = false,
}: AssignPositionDialogProps) {
  const t = useTranslations("people.clubDetail.assign");
  const tRoles = useTranslations("clubs.detail.roles");
  const run = useDetailAction();
  const [search, setSearch] = useState("");
  const [userId, setUserId] = useState("");
  const [classId, setClassId] = useState("");
  const [responsibility, setResponsibility] = useState("primary");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eligibility, setEligibility] = useState<EligibilityState | null>(null);

  const isCounselor = positionKey === "counselor";
  const candidates = useMemo(() => {
    const seen = new Set<string>(excludeUserIds);
    const rows: PositionCandidate[] = [];
    for (const member of members) {
      if (seen.has(member.user_id)) continue;
      seen.add(member.user_id);
      rows.push(member);
    }
    return rows;
  }, [members, excludeUserIds]);

  const term = search.trim();
  const registered = useRegisteredPeople(term, open && searchRegistered);
  const outsiders = useMemo(() => {
    const known = new Set([...excludeUserIds, ...members.map((member) => member.user_id)]);
    return (registered.result?.people ?? []).filter((person) => !known.has(person.user_id));
  }, [registered.result, excludeUserIds, members]);

  const eligibilityKey = `${sectionId}:${roleId ?? ""}`;
  const checkEligibility = open && roleId != null;

  const current = eligibility?.key === eligibilityKey ? eligibility : null;
  /** Ids the list does not answer for, as a stable effect dependency. */
  const uncheckedIds = [...candidates.filter((person) => person.eligible === undefined), ...outsiders]
    .map((person) => person.user_id)
    .filter((id) => !current?.byUser[id])
    .join(",");

  useEffect(() => {
    if (!checkEligibility || !roleId || !uncheckedIds) return;
    let cancelled = false;
    void mapWithConcurrency(uncheckedIds.split(","), ELIGIBILITY_CONCURRENCY, async (id) => {
      try {
        const payload = await getAssignableRoles(clubId, sectionId, id);
        return [id, eligibilityForRole(payload.roles, roleId)] as const;
      } catch {
        // The server still enforces the rules on submit.
        return [id, { status: "unknown" } as MemberEligibility] as const;
      }
    }).then((entries) => {
      if (cancelled) return;
      setEligibility((previous) => ({
        key: eligibilityKey,
        byUser: {
          ...(previous?.key === eligibilityKey ? previous.byUser : {}),
          ...Object.fromEntries(entries),
        },
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [checkEligibility, uncheckedIds, clubId, sectionId, roleId, eligibilityKey]);

  function stateOf(id: string): MemberEligibility | "checking" {
    if (!checkEligibility) return { status: "ok" };
    const known = candidates.find((person) => person.user_id === id)?.eligible;
    if (known !== undefined) return known ? { status: "ok" } : { status: "blocked", code: null };
    return current?.byUser[id] ?? "checking";
  }

  function reasonOf(code: string | null) {
    return code === GM_SECTION_CODE
      ? tRoles("roleBlockedMemberInGmSection")
      : tRoles("roleBlockedGuideMajorRequired");
  }

  const needle = foldForSearch(term);
  const visible = candidates
    .filter((member) => !needle || foldForSearch(member.name).includes(needle))
    .map(
      (member): Person => ({
        user_id: member.user_id,
        name: member.name,
        picture_url: member.picture_url,
        detail: member.otherSection ?? member.className,
        blockedReason: null,
      }),
    );
  const registeredPeople = outsiders.map(
    (person): Person => ({
      user_id: person.user_id,
      name: person.name,
      picture_url: person.picture_url,
      detail: person.clubs.length ? t("currentClub", { clubs: person.clubs.join(", ") }) : t("noClub"),
      blockedReason: person.profileComplete ? null : t("incompleteProfile"),
    }),
  );

  function blockedReasonOf(person: Person): string | null {
    if (person.blockedReason) return person.blockedReason;
    const state = stateOf(person.user_id);
    return state !== "checking" && state.status === "blocked" ? reasonOf(state.code) : null;
  }

  // Only a person on screen can be submitted: a new search drops the choice.
  const selected = [...visible, ...registeredPeople].find((person) => person.user_id === userId);
  const selectedOutsider: RegisteredPerson | undefined = outsiders.find((person) => person.user_id === userId);
  const ready =
    selected !== undefined && blockedReasonOf(selected) === null && roleId != null && (!isCounselor || Boolean(classId));

  async function submit() {
    if (!ready) return;
    setPending(true);
    setError(null);
    try {
      await run(() => {
        const formData = new FormData();
        formData.set("club_id", String(clubId));
        formData.set("section_id", String(sectionId));
        formData.set("user_id", userId);
        formData.set("ecclesiastical_year_id", String(yearId));
        formData.set("role_id", roleId ?? "");
        formData.set("start_date", todayInDisplayZone());
        if (isCounselor) {
          formData.set("class_id", classId);
          formData.set("responsibility_type", responsibility);
          return assignClassCounselorAction({}, formData);
        }
        return assignClubRoleAction({}, formData);
      });
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("failed"));
    } finally {
      setPending(false);
    }
  }

  function registeredNote(): string | null {
    if (!registered.active) return t("registeredHint", { min: REGISTERED_SEARCH_MIN });
    if (registered.loading) return t("registeredLoading");
    if (registered.result?.failed) return t("registeredError");
    if (registered.result?.more) return t("registeredMore");
    return outsiders.length === 0 ? t("registeredEmpty") : null;
  }

  function renderPerson(person: Person) {
    const reason = blockedReasonOf(person);
    const id = `assign-position-${person.user_id}`;
    return (
      <div
        key={person.user_id}
        className={cn(
          "flex items-center gap-3 rounded-lg px-2 py-1.5 has-[[data-state=checked]]:bg-primary/10",
          reason && "opacity-60",
        )}
      >
        <RadioGroupItem
          id={id}
          value={person.user_id}
          disabled={reason !== null}
          aria-describedby={reason ? `${id}-why` : undefined}
        />
        <Label htmlFor={id} className="flex min-w-0 flex-1 items-center gap-2.5 font-normal">
          <UserAvatar src={person.picture_url} name={person.name} size={28} />
          <span className="min-w-0">
            <span className="block truncate font-medium">{person.name}</span>
            {person.detail ? (
              <span className="block truncate text-muted-foreground text-xs">{person.detail}</span>
            ) : null}
          </span>
        </Label>
        {reason ? (
          <span id={`${id}-why`} className="max-w-[45%] text-right text-muted-foreground text-xs">
            {reason}
          </span>
        ) : stateOf(person.user_id) === "checking" ? (
          <span className="text-muted-foreground text-xs">{t("checking")}</span>
        ) : null}
      </div>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (!next) {
          setSearch("");
          setUserId("");
          setClassId("");
          setResponsibility("primary");
          setError(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("title", { position: positionLabel })}</DialogTitle>
          <DialogDescription>
            {yearLabel
              ? t("context", { section: sectionName, year: yearLabel })
              : sectionName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="assign-position-search">{t("person")}</Label>
            <Input
              id="assign-position-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={
                searchRegistered ? t("searchDirector") : t("searchPlaceholder", { count: candidates.length })
              }
              autoComplete="off"
            />
            {candidates.length === 0 && !searchRegistered ? (
              <p className="text-muted-foreground text-sm">{t("noCandidates")}</p>
            ) : (
              <RadioGroup
                value={userId}
                onValueChange={setUserId}
                aria-label={t("person")}
                className="max-h-64 gap-1 overflow-y-auto"
              >
                {visible.map(renderPerson)}
                {registeredPeople.length > 0 ? (
                  <p className="px-2 pt-2 font-medium text-muted-foreground text-xs">{t("registeredTitle")}</p>
                ) : null}
                {registeredPeople.map(renderPerson)}
              </RadioGroup>
            )}
            {searchRegistered ? (
              <p role="status" className="text-muted-foreground text-xs">
                {registeredNote()}
              </p>
            ) : null}
            {selected && selectedOutsider && selectedOutsider.clubs.length > 0 ? (
              <p className="text-sm">
                {t("keepsClub", { name: selected.name, clubs: selectedOutsider.clubs.join(", ") })}
              </p>
            ) : null}
          </div>

          {isCounselor ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="assign-position-class">{tRoles("classLabel")}</Label>
                <Select value={classId} onValueChange={setClassId}>
                  <SelectTrigger id="assign-position-class" className="w-full">
                    <SelectValue placeholder={t("classPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((row) => (
                      <SelectItem key={row.class_id} value={String(row.class_id)}>
                        {row.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="assign-position-responsibility">{tRoles("responsibilityLabel")}</Label>
                <Select value={responsibility} onValueChange={setResponsibility}>
                  <SelectTrigger id="assign-position-responsibility" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="primary">{tRoles("responsibilityPrimary")}</SelectItem>
                    <SelectItem value="assistant">{tRoles("responsibilityAssistant")}</SelectItem>
                    <SelectItem value="substitute">{tRoles("responsibilitySubstitute")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            {t("cancel")}
          </Button>
          <Button onClick={() => void submit()} loading={pending} disabled={!ready}>
            {t("submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
