"use client";

import { camporeeJudgeName } from "@/lib/camporees/judge-name";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Scale,
  Trash2,
  UserPlus,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Group, GroupLabel, StateRow } from "@/components/camporees/camporee-panel-ui";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { EmptyState } from "@/components/shared/empty-state";
import { KpiStrip, KpiStripItem } from "@/components/shared/kpi-strip";
import {
  assignCamporeeEventJudgeAction,
  deleteCamporeeEventJudgeAssignmentAction,
  replaceCamporeeEventJudgeAssignmentAction,
  type CamporeeScoringActionState,
} from "@/lib/camporee-scoring/actions";
import { cn } from "@/lib/utils";
import type { BackendCamporeeEvent } from "@/lib/api/camporee-events";
import type {
  CamporeeEventJudgeAssignment,
  CamporeeJudge,
  CamporeeJudgeRole,
  CamporeeScoringTarget,
} from "@/lib/api/camporee-scoring";

export interface EventJudgeAssignmentsPanelProps {
  camporeeId: number;
  isUnionCamporee?: boolean;
  events: BackendCamporeeEvent[];
  judges: CamporeeJudge[];
  assignmentsByEvent: Record<number, CamporeeEventJudgeAssignment[]>;
  targetsByEvent: Record<number, CamporeeScoringTarget[]>;
  /** The event list comes without rubrics: they are loaded per event. */
  rubricsByEvent?: Record<number, unknown[]>;
  canEdit?: boolean;
}

function getJudgeName(judges: CamporeeJudge[], judgeId: string) {
  const judge = judges.find((item) => item.camporee_judge_id === judgeId);
  return (judge && camporeeJudgeName(judge)) || judgeId;
}

/** The primary judge writes the official score, so it cannot be someone of that section. */
function isOwnSectionPrimary(
  judge: CamporeeJudge | undefined,
  sectionId: number | null | undefined,
  role: CamporeeJudgeRole,
) {
  return (
    role === "primary" &&
    sectionId != null &&
    (judge?.own_section_ids?.includes(sectionId) ?? false)
  );
}

/**
 * A primary assigned before joining the section: the server refuses their
 * score, so the section needs another judge while it has no result.
 */
function needsAnotherPrimary(
  assignment: CamporeeEventJudgeAssignment | undefined,
  target: CamporeeScoringTarget,
  judges: CamporeeJudge[],
) {
  if (!assignment || target.active_result_id) return false;
  const judge = judges.find((item) => item.camporee_judge_id === assignment.camporee_judge_id);
  return isOwnSectionPrimary(judge, target.club_section_id, assignment.judge_role);
}

/**
 * Lists with this option use `position="popper"`: the default position needs an
 * enabled option to align with, and stays invisible when all are blocked.
 */
function JudgeOption({
  judge,
  sectionId,
  role,
}: {
  judge: CamporeeJudge;
  sectionId: number | null | undefined;
  role: CamporeeJudgeRole;
}) {
  const t = useTranslations("camporees.judgeAssignments");
  const name = camporeeJudgeName(judge) || judge.user_id;
  const blocked = isOwnSectionPrimary(judge, sectionId, role);
  return (
    <SelectItem value={judge.camporee_judge_id} disabled={blocked}>
      {blocked ? t("ownSectionOption", { name }) : name}
    </SelectItem>
  );
}

function JudgeSlot({
  label,
  name,
  role,
  empty,
  canEdit,
  judges,
  sectionId,
  currentJudgeId,
  busy,
  onAssignRequest,
  onReplace,
  onRemove,
}: {
  label: string;
  name?: string;
  role: CamporeeJudgeRole;
  empty?: boolean;
  canEdit?: boolean;
  judges: CamporeeJudge[];
  sectionId: number;
  currentJudgeId?: string;
  busy?: boolean;
  onAssignRequest?: () => void;
  onReplace?: (judgeId: string) => void;
  onRemove?: () => void;
}) {
  const t = useTranslations("camporees.judgeAssignments");
  const intent = role === "primary" ? "primary" : "info";
  const [isReplacing, setIsReplacing] = useState(false);
  const [nextJudgeId, setNextJudgeId] = useState(currentJudgeId ?? "");

  function startReplacing() {
    setNextJudgeId(currentJudgeId ?? "");
    setIsReplacing(true);
  }

  if (canEdit && !empty && isReplacing) {
    return (
      <div className="flex min-w-[180px] flex-1 flex-col gap-2 rounded-xl bg-card px-3 py-2 ring-1 ring-foreground/10">
        <p className="text-xs font-medium text-muted-foreground">
          {t("changeJudge")}
        </p>
        <Select value={nextJudgeId} onValueChange={setNextJudgeId}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder={t("selectPlaceholder")} />
          </SelectTrigger>
          <SelectContent position="popper">
            {judges.map((judge) => (
              <JudgeOption
                key={judge.camporee_judge_id}
                judge={judge}
                sectionId={sectionId}
                role={role}
              />
            ))}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            className="flex-1"
            disabled={busy || !nextJudgeId || nextJudgeId === currentJudgeId}
            onClick={() => {
              if (!nextJudgeId || !onReplace) return;
              onReplace(nextJudgeId);
              setIsReplacing(false);
            }}
          >
            {t("saveJudgeChange")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => setIsReplacing(false)}
          >
            {t("cancelEdit")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        // Wide enough for label + «Asignar»; below that the slots wrap.
        "flex min-w-[200px] flex-1 items-center gap-2 rounded-xl px-3 py-2 ring-1",
        empty
          ? "bg-muted/20 ring-border/60"
          : "bg-card ring-foreground/10",
      )}
    >
      <div
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full",
          empty ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary",
        )}
      >
        <UserRound className="size-4" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-muted-foreground">
          {label}
        </p>
        <p
          className={cn(
            "truncate text-sm font-medium",
            empty && "text-muted-foreground",
          )}
        >
          {empty ? "—" : name}
        </p>
      </div>
      {!empty && <StatusBadge intent={intent} size="xs" label={label} />}

      {canEdit && empty && onAssignRequest && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="shrink-0"
          disabled={busy}
          onClick={onAssignRequest}
        >
          {t("assignSlot")}
        </Button>
      )}

      {canEdit && !empty && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              disabled={busy}
              aria-label={t("editAssignment")}
            >
              <MoreHorizontal className="size-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={startReplacing}>
              <Pencil className="size-4" aria-hidden />
              {t("changeJudge")}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              disabled={busy || !onRemove}
              onSelect={() => onRemove?.()}
            >
              <Trash2 className="size-4" aria-hidden />
              {t("removeAssignment")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

type EventSummary = {
  event: BackendCamporeeEvent;
  targets: CamporeeScoringTarget[];
  activeAssignments: CamporeeEventJudgeAssignment[];
  sectionsWithPrimary: number;
  pendingSections: number;
  /** Sections whose primary judge cannot score them. */
  blockedSections: number;
  primaryJudgeNames: string[];
};

export function EventJudgeAssignmentsPanel({
  camporeeId,
  isUnionCamporee = false,
  events,
  judges,
  assignmentsByEvent,
  targetsByEvent,
  rubricsByEvent,
  canEdit = false,
}: EventJudgeAssignmentsPanelProps) {
  const t = useTranslations("camporees.judgeAssignments");
  const tJudges = useTranslations("evaluation.camporeeEvents.judges");
  const router = useRouter();
  const [removing, setRemoving] = useState<CamporeeEventJudgeAssignment | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [localAssignments, setLocalAssignments] = useState(assignmentsByEvent);

  useEffect(() => {
    setLocalAssignments(assignmentsByEvent);
  }, [assignmentsByEvent]);

  const scoringEvents = useMemo(
    () => events.filter((event) => event.scoring_enabled),
    [events],
  );

  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<number | null>(null);
  const [selectedJudgeId, setSelectedJudgeId] = useState<string>("");
  const [selectedRole, setSelectedRole] = useState<CamporeeJudgeRole>("primary");

  const eventSummaries = useMemo<EventSummary[]>(() => {
    return scoringEvents.map((event) => {
      const targets = targetsByEvent[event.camporee_event_id] ?? [];
      const activeAssignments = (localAssignments[event.camporee_event_id] ?? []).filter(
        (item) => item.active,
      );
      const primaryAssignments = activeAssignments.filter(
        (item) => item.judge_role === "primary",
      );
      const primarySectionIds = new Set(
        primaryAssignments.map((item) => item.club_section_id),
      );
      const sectionsWithPrimary = targets.filter((target) =>
        primarySectionIds.has(target.club_section_id),
      ).length;
      const primaryJudgeIds = [...new Set(primaryAssignments.map((a) => a.camporee_judge_id))];
      const primaryJudgeNames = primaryJudgeIds.map((id) => getJudgeName(judges, id));

      return {
        event,
        targets,
        activeAssignments,
        sectionsWithPrimary,
        pendingSections: Math.max(targets.length - sectionsWithPrimary, 0),
        blockedSections: targets.filter((target) =>
          needsAnotherPrimary(
            primaryAssignments.find((item) => item.club_section_id === target.club_section_id),
            target,
            judges,
          ),
        ).length,
        primaryJudgeNames,
      };
    });
  }, [judges, localAssignments, scoringEvents, targetsByEvent]);

  const selectedSummary = eventSummaries.find(
    (item) => item.event.camporee_event_id === selectedEventId,
  );

  const activeAssignments = useMemo(
    () => selectedSummary?.activeAssignments ?? [],
    [selectedSummary],
  );
  const targets = selectedSummary?.targets ?? [];
  const selectedEvent = selectedSummary?.event;
  const sectionsWithPrimary = selectedSummary?.sectionsWithPrimary ?? 0;
  const pendingSections = selectedSummary?.pendingSections ?? 0;
  const blockedSections = selectedSummary?.blockedSections ?? 0;

  const primaryConflict = useMemo(() => {
    if (!selectedSectionId || selectedRole !== "primary") return false;
    return activeAssignments.some(
      (assignment) =>
        assignment.judge_role === "primary" &&
        assignment.club_section_id === selectedSectionId,
    );
  }, [activeAssignments, selectedRole, selectedSectionId]);

  // The judge can be picked before the section or the role.
  const ownSectionConflict = isOwnSectionPrimary(
    judges.find((judge) => judge.camporee_judge_id === selectedJudgeId),
    selectedSectionId,
    selectedRole,
  );

  function openEvent(eventId: number) {
    setSelectedEventId(eventId);
    setSelectedSectionId(null);
    setSelectedJudgeId("");
    setSelectedRole("primary");
    setActionError(null);
  }

  function backToList() {
    setSelectedEventId(null);
    setSelectedSectionId(null);
    setSelectedJudgeId("");
    setSelectedRole("primary");
    setActionError(null);
  }

  function requestAssign(sectionId: number, role: CamporeeJudgeRole) {
    setSelectedSectionId(sectionId);
    setSelectedRole(role);
    setSelectedJudgeId("");
    setActionError(null);
  }

  /**
   * Runs a judge-assignment mutation. The list is updated from the action
   * result right away; the route is refreshed in the background afterwards so
   * the rest of the page (tab counters, score entry) catches up without
   * blocking the UI or the toast.
   */
  async function runMutation(
    action: (
      prevState: CamporeeScoringActionState,
      formData: FormData,
    ) => Promise<CamporeeScoringActionState>,
    formData: FormData,
    successMessage: string,
    onSuccess?: (result: CamporeeScoringActionState) => void,
    options: { refreshOnError?: boolean } = {},
  ) {
    if (isPending) return;
    setActionError(null);
    setIsPending(true);
    let result: CamporeeScoringActionState;
    try {
      result = await action({}, formData);
    } catch {
      result = { error: t("mutationFailed") };
    } finally {
      setIsPending(false);
    }

    if (result.error) {
      setActionError(result.error);
      toast.error(result.error);
      // A replace deletes before it assigns, so a failure can leave the server
      // ahead of the list we show.
      if (options.refreshOnError) router.refresh();
      return;
    }

    onSuccess?.(result);
    toast.success(successMessage);
    router.refresh();
  }

  function deactivateLocal(assignment: CamporeeEventJudgeAssignment) {
    setLocalAssignments((prev) => ({
      ...prev,
      [assignment.camporee_event_id]: (prev[assignment.camporee_event_id] ?? []).map(
        (item) =>
          item.camporee_event_judge_assignment_id ===
          assignment.camporee_event_judge_assignment_id
            ? { ...item, active: false }
            : item,
      ),
    }));
  }

  function addLocal(assignment: CamporeeEventJudgeAssignment) {
    setLocalAssignments((prev) => ({
      ...prev,
      [assignment.camporee_event_id]: [
        ...(prev[assignment.camporee_event_id] ?? []).filter(
          (item) =>
            item.camporee_event_judge_assignment_id !==
            assignment.camporee_event_judge_assignment_id,
        ),
        assignment,
      ],
    }));
  }

  function handleAssignSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedEventId || !selectedSectionId || !selectedJudgeId) return;

    void runMutation(
      assignCamporeeEventJudgeAction,
      new FormData(event.currentTarget),
      t("toastAssigned"),
      (result) => {
        if (result.assignment) addLocal(result.assignment);
        setSelectedSectionId(null);
        setSelectedJudgeId("");
        setSelectedRole("primary");
      },
    );
  }

  function handleRemove(assignment: CamporeeEventJudgeAssignment) {
    const formData = new FormData();
    formData.set("assignment_id", assignment.camporee_event_judge_assignment_id);
    formData.set("camporee_id", String(camporeeId));
    formData.set("is_union", isUnionCamporee ? "true" : "false");

    return runMutation(
      deleteCamporeeEventJudgeAssignmentAction,
      formData,
      t("toastRemoved"),
      () => deactivateLocal(assignment),
    );
  }

  function handleReplace(
    assignment: CamporeeEventJudgeAssignment,
    nextJudgeId: string,
    target: CamporeeScoringTarget,
  ) {
    const formData = new FormData();
    formData.set("assignment_id", assignment.camporee_event_judge_assignment_id);
    formData.set("event_id", String(assignment.camporee_event_id));
    formData.set("camporee_id", String(camporeeId));
    formData.set("is_union", isUnionCamporee ? "true" : "false");
    formData.set("club_section_id", String(assignment.club_section_id));
    formData.set("camporee_judge_id", nextJudgeId);
    formData.set("judge_role", assignment.judge_role);
    if (target.camporee_club_id) {
      formData.set("camporee_club_id", String(target.camporee_club_id));
    }

    void runMutation(
      replaceCamporeeEventJudgeAssignmentAction,
      formData,
      t("toastReplaced"),
      (result) => {
        deactivateLocal(assignment);
        if (result.assignment) addLocal(result.assignment);
      },
      { refreshOnError: true },
    );
  }

  const tp = useTranslations("camporees.panel.assign");

  if (scoringEvents.length === 0) {
    return (
      <section>
        <GroupLabel aside={<span className="text-[13px] text-muted-foreground">{tp("hint")}</span>}>
          {tp("title")}
        </GroupLabel>
        <Group>
          <StateRow icon={Scale} title={t("emptyEventsTitle")} text={t("emptyEventsDescription")} />
        </Group>
      </section>
    );
  }

  const sheetOpen = Boolean(selectedEventId && selectedSummary);

  return (
    <section>
      <GroupLabel aside={<span className="hidden text-[13px] text-muted-foreground sm:inline">{tp("hint")}</span>}>
        {tp("title")}
      </GroupLabel>
      <Group>
        <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_1rem] gap-3 px-3.5 py-2 text-xs font-medium text-muted-foreground md:grid">
          <span>{tp("colEvent")}</span>
          <span>{tp("colJudges")}</span>
          <span />
        </div>
        {eventSummaries.map((summary) => {
          const gaps = summary.pendingSections;
          const none = summary.sectionsWithPrimary === 0;
          const names = summary.primaryJudgeNames.join(", ");
          return (
            <button
              key={summary.event.camporee_event_id}
              type="button"
              onClick={() => openEvent(summary.event.camporee_event_id)}
              className="grid w-full grid-cols-[minmax(0,1fr)_1rem] items-center gap-3 px-3.5 py-2.5 text-left text-sm outline-none transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_1rem]"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{summary.event.title}</span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  {(() => {
                    // Unknown (not loaded) is not zero: then only the points are said.
                    const rubrics =
                      rubricsByEvent?.[summary.event.camporee_event_id]?.length ??
                      summary.event.rubrics?.length;
                    return rubrics === undefined
                      ? tp("eventMetaPoints", { points: summary.event.max_points })
                      : tp("eventMeta", { rubrics, points: summary.event.max_points });
                  })()}
                </span>
              </span>
              <span className="col-span-2 row-start-2 flex min-w-0 items-center gap-2 md:col-span-1 md:row-start-auto">
                {summary.blockedSections > 0 && (
                  <StatusBadge
                    intent="warning"
                    size="xs"
                    label={t("changePrimaryCount", { count: summary.blockedSections })}
                  />
                )}
                {gaps === 0 && summary.targets.length > 0 ? (
                  summary.blockedSections === 0 && <StatusBadge intent="success" size="xs" label={tp("coverageAll")} />
                ) : none ? (
                  <StatusBadge intent="destructive" size="xs" label={tp("coverageNone")} />
                ) : (
                  <StatusBadge intent="warning" size="xs" label={tp("coverageGaps", { count: gaps })} />
                )}
                <span className="truncate text-[13px] text-muted-foreground" title={names}>
                  {names}
                </span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground md:col-start-3" aria-hidden />
            </button>
          );
        })}
      </Group>

      <Sheet open={sheetOpen} onOpenChange={(open) => !open && backToList()}>
        <SheetContent side="right" className="gap-0 overflow-y-auto data-[side=right]:sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>{tp("sheetTitle", { event: selectedEvent?.title ?? "" })}</SheetTitle>
            <SheetDescription>{t("detailDescription")}</SheetDescription>
            <div className="flex flex-wrap gap-2 pt-1">
              <StatusBadge
                intent={
                  pendingSections === 0 && blockedSections === 0 && targets.length > 0 ? "success" : "warning"
                }
                size="xs"
                label={
                  pendingSections > 0 || targets.length === 0
                    ? tp("coverageGaps", { count: pendingSections })
                    : blockedSections > 0
                      ? t("changePrimaryCount", { count: blockedSections })
                      : tp("coverageAll")
                }
              />
            </div>
          </SheetHeader>
          <div className="space-y-6 px-4 pb-6">
            <KpiStrip aria-label={t("statSections")}>
              <KpiStripItem label={t("statSections")} value={targets.length} />
              <KpiStripItem
                label={t("statCovered")}
                value={sectionsWithPrimary}
                subline={
                  blockedSections > 0
                    ? t("changePrimaryCount", { count: blockedSections })
                    : t("statCoveredHint")
                }
              />
              <KpiStripItem
                label={t("statPending")}
                value={pendingSections}
                subline={t("statPendingHint")}
                emphasis={pendingSections > 0}
              />
            </KpiStrip>

            {actionError && (
              <p className="text-sm text-destructive" role="alert">
                {actionError}
              </p>
            )}

            <DataTableShell>
              <div className="grid gap-3 border-b px-4 py-3 text-xs font-medium text-muted-foreground md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                <span>{t("matrixSectionColumn")}</span>
                <span>{t("matrixJudgesColumn")}</span>
              </div>

              {targets.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon={UserPlus}
                    title={t("emptySectionsTitle")}
                    description={t("emptySectionsDescription")}
                    variant="no-results"
                  />
                </div>
              ) : (
                <div className="divide-y divide-border/60">
                  {targets.map((target) => {
                    const sectionAssignments = activeAssignments.filter(
                      (item) => item.club_section_id === target.club_section_id,
                    );
                    const primary = sectionAssignments.find(
                      (item) => item.judge_role === "primary",
                    );
                    const assistants = sectionAssignments.filter(
                      (item) => item.judge_role === "assistant",
                    );
                    const missingPrimary = !primary;

                    return (
                      <div
                        key={target.club_section_id}
                        className={cn(
                          "grid gap-4 px-4 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:items-start",
                          missingPrimary && "bg-warning/5",
                        )}
                      >
                        <div className="space-y-1">
                          <p className="font-medium leading-snug">
                            {target.club_name ?? t("unknownClub")}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {target.section_name ??
                              t("sectionFallback", { id: target.club_section_id })}
                          </p>
                          {missingPrimary && (
                            <StatusBadge
                              intent="warning"
                              size="xs"
                              label={t("missingPrimaryBadge")}
                            />
                          )}
                          {needsAnotherPrimary(primary, target, judges) && (
                            <p className="text-[13px] text-destructive">{t("changePrimaryHint")}</p>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap">
                          <JudgeSlot
                            label={t("rolePrimary")}
                            name={
                              primary
                                ? getJudgeName(judges, primary.camporee_judge_id)
                                : undefined
                            }
                            role="primary"
                            empty={!primary}
                            canEdit={canEdit}
                            judges={judges}
                            sectionId={target.club_section_id}
                            currentJudgeId={primary?.camporee_judge_id}
                            busy={isPending}
                            onAssignRequest={() =>
                              requestAssign(target.club_section_id, "primary")
                            }
                            onReplace={
                              primary
                                ? (judgeId) => handleReplace(primary, judgeId, target)
                                : undefined
                            }
                            onRemove={primary ? () => setRemoving(primary) : undefined}
                          />
                          {assistants.length > 0 ? (
                            assistants.map((assistant) => (
                              <JudgeSlot
                                key={assistant.camporee_event_judge_assignment_id}
                                label={t("roleAssistant")}
                                name={getJudgeName(judges, assistant.camporee_judge_id)}
                                role="assistant"
                                canEdit={canEdit}
                                judges={judges}
                                sectionId={target.club_section_id}
                                currentJudgeId={assistant.camporee_judge_id}
                                busy={isPending}
                                onReplace={(judgeId) =>
                                  handleReplace(assistant, judgeId, target)
                                }
                                onRemove={() => setRemoving(assistant)}
                              />
                            ))
                          ) : (
                            <JudgeSlot
                              label={t("roleAssistant")}
                              role="assistant"
                              empty
                              canEdit={canEdit}
                              judges={judges}
                              sectionId={target.club_section_id}
                              busy={isPending}
                              onAssignRequest={() =>
                                requestAssign(target.club_section_id, "assistant")
                              }
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </DataTableShell>

            {canEdit && (
              <div>
                <div className="rounded-xl bg-card p-5 shadow-card">
                  <div className="mb-4 space-y-1">
                    <p className="text-sm font-medium">{t("assignFormTitle")}</p>
                    <p className="text-sm text-muted-foreground">{t("assignFormDescription")}</p>
                  </div>

                  <form onSubmit={handleAssignSubmit} className="space-y-4">
                    <input type="hidden" name="camporee_id" value={camporeeId} />
                    <input
                      type="hidden"
                      name="is_union"
                      value={isUnionCamporee ? "true" : "false"}
                    />
                    <input type="hidden" name="event_id" value={selectedEventId ?? ""} />
                    <input
                      type="hidden"
                      name="club_section_id"
                      value={selectedSectionId ?? ""}
                    />
                    <input type="hidden" name="judge_role" value={selectedRole} />
                    <input type="hidden" name="camporee_judge_id" value={selectedJudgeId} />

                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-2">
                        <Label htmlFor="assignment-section">{t("sectionLabel")}</Label>
                        <Select
                          value={selectedSectionId ? String(selectedSectionId) : ""}
                          onValueChange={(value) =>
                            setSelectedSectionId(value ? Number(value) : null)
                          }
                        >
                          <SelectTrigger id="assignment-section" className="w-full">
                            <SelectValue placeholder={t("selectPlaceholder")} />
                          </SelectTrigger>
                          <SelectContent>
                            {targets.map((target) => (
                              <SelectItem
                                key={target.club_section_id}
                                value={String(target.club_section_id)}
                              >
                                {target.club_name ?? t("unknownClub")} ·{" "}
                                {target.section_name ??
                                  t("sectionFallback", { id: target.club_section_id })}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="assignment-judge">{t("judgeLabel")}</Label>
                        <Select value={selectedJudgeId} onValueChange={setSelectedJudgeId}>
                          <SelectTrigger id="assignment-judge" className="w-full">
                            <SelectValue placeholder={t("selectPlaceholder")} />
                          </SelectTrigger>
                          <SelectContent position="popper">
                            {judges.map((judge) => (
                              <JudgeOption
                                key={judge.camporee_judge_id}
                                judge={judge}
                                sectionId={selectedSectionId}
                                role={selectedRole}
                              />
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="assignment-role">{t("roleLabel")}</Label>
                        <Select
                          value={selectedRole}
                          onValueChange={(value) =>
                            setSelectedRole(value as CamporeeJudgeRole)
                          }
                        >
                          <SelectTrigger id="assignment-role" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="primary">{t("rolePrimary")}</SelectItem>
                            <SelectItem value="assistant">{t("roleAssistant")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="submit"
                        loading={isPending}
                        disabled={
                          primaryConflict ||
                          ownSectionConflict ||
                          !selectedSectionId ||
                          !selectedJudgeId
                        }
                        className="rounded-full px-6"
                      >
                        {t("assignButton")}
                      </Button>
                      {(primaryConflict || ownSectionConflict) && (
                        <p className="text-sm text-destructive" role="alert">
                          {primaryConflict ? t("primaryConflict") : t("ownSectionConflict")}
                        </p>
                      )}
                    </div>
                  </form>
                </div>
              </div>
            )}

          </div>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        tone="destructive"
        title={tJudges("removeTitle", {
          name: removing ? getJudgeName(judges, removing.camporee_judge_id) : "",
        })}
        description={tJudges("removeDescription", {
          section: removing
            ? (targets.find((target) => target.club_section_id === removing.club_section_id)
                ?.section_name ?? t("sectionFallback", { id: removing.club_section_id }))
            : "",
          event: selectedEvent?.title ?? "",
          role: (removing?.judge_role === "primary" ? t("rolePrimary") : t("roleAssistant")).toLocaleLowerCase(),
        })}
        confirmLabel={tJudges("removeConfirm")}
        pending={isPending}
        onConfirm={async () => {
          if (removing) await handleRemove(removing);
          setRemoving(null);
        }}
      />
    </section>
  );
}
