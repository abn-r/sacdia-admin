"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  FolderSearch,
  Image as ImageIcon,
  Info,
  Lock,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, type StatusIntent } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { EvidenceInlineViewer } from "@/components/annual-folders/evidence-inline-viewer";
import {
  FolderStats,
  SectionHistory,
  SectionStateChip,
  historyOf,
} from "@/components/annual-folders/evidence-folder-review-parts";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DetailHeader } from "@/components/shared/detail-header";
import { ErrorState } from "@/components/shared/error-state";
import { SplitInbox } from "@/components/shared/split-inbox";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import {
  closeFolder,
  confirmUnionSection,
  evaluateSection,
  getFolder,
  getFolderEvaluations,
  reopenSection,
  setEvidenceReviewerNote,
} from "@/lib/api/annual-folders";
import type {
  AnnualFolder,
  AnnualFolderSituation,
  FolderEvidence,
  FolderSectionWithEvidences,
  SectionEvaluation,
  SectionHistoryEvent,
  UnionConfirmationDecision,
} from "@/lib/api/annual-folders";
import { ApiError } from "@/lib/api/client";
import { errorStateFromError } from "@/lib/api/error-state";
import { useScreenAccess } from "@/lib/auth/screen-catalog/use-screen-access";
import {
  CLUBS_EVIDENCE_FOLDERS_BASE,
  CLUBS_EVIDENCE_FOLDERS_TEMPLATES,
} from "@/lib/clubs/evidence-folders-paths";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { daysSince, daysUntil } from "@/lib/evidence-folders/queue";
import {
  actionableStatesFor,
  canReopenState,
  closeImpact,
  defaultSectionId,
  latestEvidenceDate,
  mergeSectionEvaluation,
  nextSectionId,
  resolveSectionState,
  sortSections,
  validatePoints,
  type SectionState,
} from "@/lib/evidence-folders/section-state";
import { useFormatDate, useFormatDateTime, useFormatNumber } from "@/lib/format-locale";
import { useToastError } from "@/lib/feedback/toast-retry";
import { REVIEW_REASON_MAX, validateReviewReason } from "@/lib/review/reason";
import { cn } from "@/lib/utils";

interface EvidenceFolderReviewProps {
  folderId: string;
  /** `folders.evaluate` capability: validate, reject, reopen, close and write notes. */
  canEvaluate?: boolean;
  /** `folders.confirm_union` capability: confirm or reject in union. */
  canConfirmUnion?: boolean;
}

type FolderBundle = { folder: AnnualFolder; evaluations: SectionEvaluation[] };

async function loadFolderBundle(folderId: string): Promise<FolderBundle> {
  const [folderResult, evaluationsResult] = await Promise.allSettled([
    getFolder(folderId),
    getFolderEvaluations(folderId),
  ]);
  if (folderResult.status === "rejected") throw folderResult.reason;
  // Non-fatal: the folder itself carries status, points and history; the
  // evaluations endpoint only adds the actors of older decisions.
  return {
    folder: folderResult.value,
    evaluations: evaluationsResult.status === "fulfilled" ? evaluationsResult.value : [],
  };
}

type Row = {
  section: FolderSectionWithEvidences;
  evaluation: SectionEvaluation | undefined;
  state: SectionState;
};

type Draft = {
  points: string;
  notes: string;
  reason: string;
  rejecting: boolean;
  attempted: boolean;
};

const EMPTY_DRAFT: Draft = { points: "", notes: "", reason: "", rejecting: false, attempted: false };

const SITUATION_INTENT: Record<AnnualFolderSituation, StatusIntent> = {
  por_evaluar: "info",
  en_union: "warning",
  con_el_club: "neutral",
  lista_para_cerrar: "success",
  cerrada: "neutral",
};

/** Props of a button the viewer cannot use: disabled, no reason text, no title. */
const gate = (allowed: boolean) =>
  allowed ? {} : ({ disabled: true, "aria-disabled": true } as const);

/** True when `el` sits inside an element that scrolls sideways (the evidence thumbnail strip). */
function inHorizontalScroller(el: HTMLElement | null): boolean {
  for (let node = el; node; node = node.parentElement) {
    if (node.scrollWidth <= node.clientWidth) continue;
    const overflowX = getComputedStyle(node).overflowX;
    if (overflowX === "auto" || overflowX === "scroll") return true;
  }
  return false;
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.message ? error.message : fallback;
}

export function EvidenceFolderReview({
  folderId,
  canEvaluate = false,
  canConfirmUnion = false,
}: EvidenceFolderReviewProps) {
  const t = useTranslations("evaluation.evidence.review");

  const query = useQuery<FolderBundle, Error>({
    queryKey: ["evidence-folders", "folder", folderId],
    queryFn: () => loadFolderBundle(folderId),
    staleTime: 15_000,
  });

  if (query.isPending) {
    return (
      <div className="space-y-4" role="status" aria-busy="true">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-[420px] w-full rounded-xl" />
      </div>
    );
  }

  if (!query.data) {
    if (query.error instanceof ApiError && query.error.status === 403) {
      return (
        <ErrorState
          kind="forbidden"
          icon={Lock}
          title={t("forbidden.title")}
          description={t("forbidden.description")}
          actions={
            <Button asChild variant="outline" size="sm">
              <Link href={CLUBS_EVIDENCE_FOLDERS_BASE}>{t("back")}</Link>
            </Button>
          }
        />
      );
    }
    const failure = errorStateFromError(query.error);
    return (
      <ErrorState
        kind={failure.kind}
        icon={FolderSearch}
        title={t("error.title")}
        description={t("error.description")}
        {...(failure.detail ? { detail: failure.detail } : {})}
        onRetry={() => void query.refetch()}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={CLUBS_EVIDENCE_FOLDERS_BASE}>{t("back")}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <ReviewBody
      bundle={query.data}
      refetch={async () => {
        await query.refetch();
      }}
      stale={query.isError ? { at: query.dataUpdatedAt } : null}
      canEvaluate={canEvaluate}
      canConfirmUnion={canConfirmUnion}
    />
  );
}

interface ReviewBodyProps {
  bundle: FolderBundle;
  refetch: () => Promise<void>;
  stale: { at: number } | null;
  canEvaluate: boolean;
  canConfirmUnion: boolean;
}

function ReviewBody({ bundle, refetch, stale, canEvaluate, canConfirmUnion }: ReviewBodyProps) {
  const t = useTranslations("evaluation.evidence.review");
  const tFolders = useTranslations("annual_folders");
  const tTitle = useTranslations("annual_folders.pageFolders");
  const tQueue = useTranslations("evaluation.evidence.queue");
  const formatDate = useFormatDate();
  const formatDateTime = useFormatDateTime();
  const formatNumber = useFormatNumber();
  const toastError = useToastError();
  const queryClient = useQueryClient();
  const { canViewScreen } = useScreenAccess();
  const focusUnion = useSearchParams()?.get("focus") === "union";

  const { folder, evaluations } = bundle;
  const closed = folder.status === "closed";
  const requiresUnion = folder.requires_union_confirmation;
  const mayEvaluate = canEvaluate && !closed;
  const mayConfirm = canConfirmUnion && !closed;

  const rows: Row[] = sortSections(folder.sections ?? []).map((section) => {
    const evaluation = mergeSectionEvaluation(section, evaluations);
    return { section, evaluation, state: resolveSectionState(evaluation?.status, requiresUnion) };
  });
  const items = rows.map((row) => ({ id: row.section.section_id, state: row.state }));
  const actionable = actionableStatesFor({ canEvaluate: mayEvaluate, canConfirmUnion: mayConfirm });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Below 1024px: the list is one view and the panel another. */
  const [panelOpen, setPanelOpen] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [evidenceIndex, setEvidenceIndex] = useState<Record<string, number>>({});
  const [noteEdit, setNoteEdit] = useState<{ id: string; text: string } | null>(null);
  const [busy, setBusy] = useState<null | "save" | "reject" | "union" | "note">(null);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  // Bumped after a decision: the reviewer is left at the foot of the previous apartado.
  const [reveal, setReveal] = useState(0);

  const effectiveId =
    selectedId && rows.some((row) => row.section.section_id === selectedId)
      ? selectedId
      : defaultSectionId(items, {
          focusUnion,
          canConfirmUnion: mayConfirm,
          canEvaluate: mayEvaluate,
        });
  const selectedIndex = rows.findIndex((row) => row.section.section_id === effectiveId);
  const selected = selectedIndex >= 0 ? rows[selectedIndex] : undefined;
  const draft = (effectiveId && drafts[effectiveId]) || EMPTY_DRAFT;

  function patchDraft(patch: Partial<Draft>) {
    if (!effectiveId) return;
    setDrafts((current) => ({
      ...current,
      [effectiveId]: { ...(current[effectiveId] ?? EMPTY_DRAFT), ...patch },
    }));
  }

  function select(id: string, options: { open?: boolean } = {}) {
    setSelectedId(id);
    setNoteEdit(null);
    if (options.open) setPanelOpen(true);
  }

  // Focus the panel title when the narrow layout switches to it.
  useEffect(() => {
    if (panelOpen) titleRef.current?.focus();
  }, [panelOpen]);

  useEffect(() => {
    if (reveal === 0) return;
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.scrollIntoView?.({ block: "start" });
  }, [reveal]);

  // j / k walk the apartados; ← → the evidences. Never while typing or with a dialog open.
  /** Returns whether it actually moved, so the key is only swallowed then. */
  const walk = useRef<(step: number, evidenceStep: number) => boolean>(() => false);
  useEffect(() => {
    walk.current = (step, evidenceStep) => {
      if (step !== 0) {
        const next = rows[selectedIndex + step];
        if (!next) return false;
        select(next.section.section_id);
        return true;
      }
      if (!selected) return false;
      const count = selected.section.evidences.length;
      if (count < 2) return false;
      const id = selected.section.section_id;
      setNoteEdit(null);
      setEvidenceIndex((current) => ({
        ...current,
        [id]: (((current[id] ?? 0) + evidenceStep) % count + count) % count,
      }));
      return true;
    };
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        target?.closest(
          "input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='tab']",
        )
      ) {
        return;
      }
      if (document.querySelector("[role='alertdialog'], [role='dialog']")) return;
      let moved = false;
      if (event.key === "j") moved = walk.current(1, 0);
      else if (event.key === "k") moved = walk.current(-1, 0);
      else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        // Inside a strip that scrolls sideways the arrows belong to the scroll.
        if (inHorizontalScroller(target)) return;
        moved = walk.current(0, event.key === "ArrowLeft" ? -1 : 1);
      } else return;
      if (moved) event.preventDefault();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const club = folder.club_enrollment?.club_section?.club;
  const clubName = club?.name ?? tTitle("titleDetail");
  const sectionName =
    folder.club_enrollment?.club_section?.name ??
    folder.club_enrollment?.club_section?.club_type?.name ??
    "";
  const title = sectionName ? `${clubName} · ${sectionName}` : clubName;
  const typeName = folder.club_enrollment?.club_section?.club_type?.name ?? sectionName;
  const logoSrc = typeName ? resolveClubTypeLogoSrc({ name: typeName }) : null;
  const points = (value: number) => formatNumber(value, { maximumFractionDigits: 2 });
  const shortDate = (iso: string) => formatDate(iso, { day: "numeric", month: "short" });

  function agoLabel(iso: string): string {
    const days = daysSince(iso);
    if (days === null) return "";
    return days <= 0 ? t("ago.today") : days === 1 ? t("ago.yesterday") : t("ago.daysAgo", { count: days });
  }

  const maxPoints = selected?.section.max_points ?? 0;
  const check = validatePoints(draft.points, maxPoints);
  const pointsError =
    draft.attempted && !check.ok ? t(`form.errors.${check.error}`, { max: maxPoints }) : null;
  const reasonStatus = validateReviewReason(draft.reason);
  const reasonError =
    draft.attempted && reasonStatus === "too_short" ? t("reject.tooShort") : null;

  function invalidateQueue() {
    void queryClient.invalidateQueries({ queryKey: ["evidence-folders", "queue"] });
  }

  /** Refresh, drop the draft and move to the next apartado that waits for this reviewer. */
  async function finishDecision(sectionId: string) {
    await refetch();
    invalidateQueue();
    setDrafts((current) => {
      const rest = { ...current };
      delete rest[sectionId];
      return rest;
    });
    const next = nextSectionId(items, sectionId, actionable);
    if (next) {
      select(next);
      setReveal((value) => value + 1);
    } else {
      setSelectedId(sectionId);
      setPanelOpen(false);
    }
  }

  async function validate() {
    if (!selected) return;
    if (!check.ok) {
      patchDraft({ attempted: true });
      return;
    }
    const { section } = selected;
    const name = section.name;
    setBusy("save");
    try {
      await evaluateSection(folder.annual_folder_id, section.section_id, {
        earned_points: check.value,
        ...(draft.notes.trim() ? { notes: draft.notes.trim() } : {}),
      });
      toast.success(
        requiresUnion
          ? t("toasts.validatedUnion", { points: check.value, name })
          : t("toasts.validated", { points: check.value, name }),
      );
      await finishDecision(section.section_id);
    } catch (error) {
      toastError({
        title: messageOf(error, t("toasts.saveFailed")),
        onRetry: () => void validate(),
      });
    } finally {
      setBusy(null);
    }
  }

  async function reject() {
    if (!selected) return;
    if (reasonStatus !== "ok") {
      patchDraft({ attempted: true });
      return;
    }
    const { section, state } = selected;
    const byUnion = state === "awaitingUnion" || state === "preapproved";
    const reason = draft.reason.trim();
    setBusy("reject");
    try {
      if (byUnion) {
        await confirmUnionSection(folder.annual_folder_id, section.section_id, {
          decision: "REJECTED_OVERRIDE" satisfies UnionConfirmationDecision,
          notes: reason,
        });
      } else {
        await evaluateSection(folder.annual_folder_id, section.section_id, {
          decision: "REJECTED",
          reason,
        });
      }
      toast.success(
        byUnion
          ? t("toasts.rejectedUnion", { name: section.name })
          : t("toasts.rejectedField", { name: section.name }),
      );
      await finishDecision(section.section_id);
    } catch (error) {
      toastError({ title: messageOf(error, t("toasts.rejectFailed")) });
    } finally {
      setBusy(null);
    }
  }

  async function confirmUnion() {
    if (!selected) return;
    const { section, evaluation } = selected;
    setBusy("union");
    try {
      await confirmUnionSection(folder.annual_folder_id, section.section_id, {
        decision: "APPROVED",
      });
      toast.success(
        t("toasts.confirmed", { name: section.name, points: evaluation?.earned_points ?? 0 }),
      );
      await finishDecision(section.section_id);
    } catch (error) {
      toastError({ title: messageOf(error, t("union.failed")) });
    } finally {
      setBusy(null);
    }
  }

  async function reopen() {
    if (!selected) return;
    try {
      await reopenSection(folder.annual_folder_id, selected.section.section_id);
    } catch (error) {
      throw new Error(messageOf(error, t("reopen.failed")));
    }
    toast.success(t("toasts.reopened", { name: selected.section.name }));
    await refetch();
    invalidateQueue();
  }

  async function close() {
    try {
      await closeFolder(folder.annual_folder_id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        await refetch();
        throw new Error(t("close.notClosable"));
      }
      throw new Error(messageOf(error, t("close.failed")));
    }
    toast.success(t("toasts.closed", { points: points(folder.total_earned_points ?? 0) }));
    await refetch();
    invalidateQueue();
  }

  async function saveNote(evidence: FolderEvidence) {
    if (!noteEdit) return;
    const text = noteEdit.text.trim();
    setBusy("note");
    try {
      await setEvidenceReviewerNote(evidence.evidence_id, text === "" ? null : text);
      toast.success(text === "" ? t("note.removed") : t("note.saved"));
      setNoteEdit(null);
      await refetch();
    } catch (error) {
      toastError({ title: messageOf(error, t("note.failed")) });
    } finally {
      setBusy(null);
    }
  }

  // ── Header ───────────────────────────────────────────────────────────────
  const earned = folder.total_earned_points ?? 0;
  const maxTotal = folder.total_max_points ?? 0;
  const minimum = folder.minimum_points ?? 0;
  const gap = Math.max(0, minimum - earned);
  const evaluatedCount = rows.filter((row) => row.state === "validated").length;
  const waitingCount = rows.filter(
    (row) => row.state === "awaitingUnion" || row.state === "preapproved",
  ).length;
  const left = daysUntil(folder.closing_date);
  const impact = closeImpact(
    rows.map((row) => ({ state: row.state, required: row.section.required })),
  );
  const closable = folder.closable === true;

  function sentAt(section: FolderSectionWithEvidences): string | null {
    const submitted = historyOf(section)
      .filter((event) => event.event === "submitted")
      .map((event) => event.created_at)
      .at(-1);
    return submitted ?? section.submission?.submitted_at ?? latestEvidenceDate(section);
  }

  function situationText(situation: AnnualFolderSituation): string {
    const waiting = rows
      .filter((row) => (situation === "por_evaluar" ? row.state === "toEvaluate" : row.state === "awaitingUnion" || row.state === "preapproved"))
      .map((row) => sentAt(row.section))
      .filter((date): date is string => Boolean(date))
      .sort()[0];
    const since = waiting ? ` ${t("next.since", { ago: agoLabel(waiting) })}` : "";
    const submitted = rows.filter((row) => row.state === "toEvaluate").length;
    switch (situation) {
      case "por_evaluar":
        return `${t("next.porEvaluar", { count: submitted, mine: String(canEvaluate) })}${since}`;
      case "en_union":
        return `${t("next.enUnion", { count: waitingCount, mine: String(canConfirmUnion) })}${since}`;
      case "con_el_club": {
        const sent = rows.some((row) => row.state !== "notSent");
        if (!sent) return t("next.conElClubNothing");
        const missing = rows.filter((row) => row.state === "notSent" && row.section.required).length;
        const rejected = rows.filter((row) => row.state === "rejected").length;
        return [
          missing > 0 ? t("next.missing", { count: missing }) : null,
          rejected > 0 ? t("next.rejected", { count: rejected }) : null,
        ]
          .filter(Boolean)
          .join(` ${t("next.and")} `);
      }
      case "lista_para_cerrar":
        return t("next.ready");
      case "cerrada":
        return t("next.closed", {
          date: folder.closed_at ? shortDate(folder.closed_at) : "—",
          points: points(earned),
        });
    }
  }

  const situation = folder.situation;

  // ── Section list ─────────────────────────────────────────────────────────
  function rowPoints(row: Row) {
    const max = row.section.max_points ?? 0;
    if (
      row.state === "validated" ||
      row.state === "awaitingUnion" ||
      row.state === "preapproved" ||
      row.state === "rejected"
    ) {
      const got = row.state === "rejected" ? 0 : (row.evaluation?.earned_points ?? 0);
      return t.rich("row.pointsOf", {
        earned: points(got),
        max: points(row.evaluation?.max_points || max),
        b: (chunks) => <b className="font-semibold text-foreground">{chunks}</b>,
      });
    }
    return t("row.worth", { points: points(max) });
  }

  // ── Panel ────────────────────────────────────────────────────────────────
  function reviewerNoteBlock(evidence: FolderEvidence) {
    const editing = noteEdit?.id === evidence.evidence_id;
    const club = evidence.notes ? (
      <div className="rounded-lg bg-muted/50 px-3 py-2">
        <span className="font-medium text-muted-foreground text-xs">{t("note.club")}</span>
        <p className="text-sm">«{evidence.notes}»</p>
      </div>
    ) : null;
    let mine: React.ReactNode;
    if (editing) {
      mine = (
        <div className="space-y-2 rounded-lg bg-muted/50 px-3 py-2">
          <Label htmlFor="evidence-reviewer-note" className="text-xs text-muted-foreground">
            {t("note.label")}
          </Label>
          <Textarea
            id="evidence-reviewer-note"
            rows={3}
            maxLength={500}
            autoFocus
            value={noteEdit.text}
            onChange={(event) => setNoteEdit({ id: evidence.evidence_id, text: event.target.value })}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              loading={busy === "note"}
              onClick={() => void saveNote(evidence)}
            >
              {t("note.save")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy === "note"}
              onClick={() => setNoteEdit(null)}
            >
              {t("note.cancel")}
            </Button>
          </div>
        </div>
      );
    } else if (evidence.reviewer_note) {
      const by = evidence.reviewer?.name ?? evidence.reviewer_noted_by ?? null;
      const at = evidence.reviewer_noted_at ? shortDate(evidence.reviewer_noted_at) : null;
      mine = (
        <div className="rounded-lg bg-muted/50 px-3 py-2">
          <span className="flex items-center gap-2 font-medium text-muted-foreground text-xs">
            {t("note.label")}
            <Button
              type="button"
              variant="link"
              size="xs"
              className="h-auto p-0 text-xs"
              {...gate(mayEvaluate)}
              onClick={() =>
                setNoteEdit({ id: evidence.evidence_id, text: evidence.reviewer_note ?? "" })
              }
            >
              {t("note.edit")}
            </Button>
          </span>
          <p className="text-sm">«{evidence.reviewer_note}»</p>
          {by || at ? (
            <small className="text-muted-foreground text-xs">{[by, at].filter(Boolean).join(", ")}</small>
          ) : null}
        </div>
      );
    } else {
      mine = (
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            {...gate(mayEvaluate)}
            onClick={() => setNoteEdit({ id: evidence.evidence_id, text: "" })}
          >
            <Pencil className="size-4" aria-hidden />
            {t("note.add")}
          </Button>
        </div>
      );
    }
    return (
      <div className="space-y-2">
        {club}
        {mine}
      </div>
    );
  }

  function evidenceBlock(row: Row) {
    const list = row.section.evidences;
    return (
      <section aria-label={t("evidences.title")} className="space-y-3">
        <h3 className="flex items-center justify-between font-medium text-muted-foreground text-sm">
          {t("evidences.title")}
          <span className="tabular-nums">{list.length}</span>
        </h3>
        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-8 text-center">
            <ImageIcon className="size-5 text-muted-foreground" aria-hidden />
            <p className="font-medium text-sm">{t("evidences.none")}</p>
            <p className="max-w-md text-muted-foreground text-sm">
              {closed ? t("evidences.noneClosed") : t("evidences.noneOpen")}
            </p>
          </div>
        ) : (
          <EvidenceInlineViewer
            evidences={list}
            index={evidenceIndex[row.section.section_id] ?? 0}
            onIndexChange={(next) => {
              setNoteEdit(null);
              setEvidenceIndex((current) => ({ ...current, [row.section.section_id]: next }));
            }}
          >
            {(() => {
              const shown = list[Math.min(evidenceIndex[row.section.section_id] ?? 0, list.length - 1)];
              return shown ? reviewerNoteBlock(shown) : null;
            })()}
          </EvidenceInlineViewer>
        )}
      </section>
    );
  }

  function result(row: Row) {
    const ev = row.evaluation;
    const max = ev?.max_points || row.section.max_points || 0;
    const rejectedEvent = [...historyOf(row.section)]
      .reverse()
      .find((event: SectionHistoryEvent) => event.event === "rejected");
    if (row.state === "notSent") {
      return (
        <div className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
          <p>
            <b className="font-semibold">{closed ? t("result.notSentClosedTitle") : t("result.notSentTitle")}</b>{" "}
            {closed
              ? t("result.notSentClosed", {
                  date: folder.closed_at ? shortDate(folder.closed_at) : "—",
                  required: String(row.section.required),
                })
              : t("result.notSent", { required: String(row.section.required) })}
          </p>
          {!closed ? <small className="text-muted-foreground text-xs">{t("result.panelNeverSends")}</small> : null}
        </div>
      );
    }
    if (row.state === "closedYear") {
      return (
        <div className="rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
          <b className="font-semibold">{t("result.closedYearTitle")}</b> {t("result.closedYear")}
        </div>
      );
    }
    if (row.state === "rejected") {
      const level =
        rejectedEvent?.level === "union" || ev?.union_decision === "REJECTED_OVERRIDE"
          ? "union"
          : "field";
      const reason = rejectedEvent?.reason ?? ev?.notes ?? "";
      const byName = rejectedEvent?.actor?.name ?? ev?.union_approver?.name ?? ev?.lf_approver?.name ?? null;
      const at = rejectedEvent?.created_at ?? ev?.union_approved_at ?? ev?.lf_approved_at ?? null;
      return (
        <div className="space-y-2" aria-label={t("result.rejectedLabel")}>
          <p className="flex items-baseline gap-2 tabular-nums">
            <b className="font-semibold text-2xl">0</b>
            <span className="text-muted-foreground text-sm">{t("result.rejectedPoints", { max: points(max) })}</span>
          </p>
          <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm">
            <b className="font-semibold text-destructive">
              {level === "union" ? t("result.rejectedByUnion") : t("result.rejectedByField")}
            </b>
            {reason ? <p>«{reason}»</p> : null}
            {byName || at ? (
              <small className="text-muted-foreground text-xs">
                {[byName, at ? shortDate(at) : null].filter(Boolean).join(", ")}
              </small>
            ) : null}
            <small className="mt-1 block text-muted-foreground text-xs">{t("result.rejectedHint")}</small>
          </div>
          {ev?.notes && ev.notes !== reason ? (
            <p className="text-muted-foreground text-sm">
              <span className="font-medium text-foreground">{t("result.fieldNote")}: </span>
              {ev.notes}
            </p>
          ) : null}
        </div>
      );
    }
    const inUnion = row.state === "awaitingUnion" || row.state === "preapproved";
    return (
      <div className="space-y-1.5" aria-label={inUnion ? t("result.fieldValidated") : t("result.validated")}>
        <p className="flex items-baseline gap-2 tabular-nums">
          <b className="font-semibold text-2xl">{points(ev?.earned_points ?? 0)}</b>
          <span className="text-muted-foreground text-sm">{t("result.pointsOfMax", { max: points(max) })}</span>
        </p>
        <small className="block text-muted-foreground text-xs">
          {inUnion ? t("result.fieldValidated") : t("result.validated")}
          {inUnion ? ` · ${t("result.countsAlready")}` : ""}
        </small>
        {ev?.notes ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-muted-foreground text-sm">
            <span className="font-medium text-foreground">{t("result.notes")}: </span>
            {ev.notes}
          </p>
        ) : null}
        {ev?.lf_approver || ev?.union_approver ? (
          <p className="text-muted-foreground text-xs">
            {[
              ev.lf_approver
                ? `${t("result.localField")}: ${ev.lf_approver.name}${ev.lf_approved_at ? ` · ${formatDateTime(ev.lf_approved_at)}` : ""}`
                : null,
              ev.union_approver
                ? `${t("result.union")}: ${ev.union_approver.name}${ev.union_approved_at ? ` · ${formatDateTime(ev.union_approved_at)}` : ""}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
      </div>
    );
  }

  function rejectBox(row: Row, byUnion: boolean) {
    return (
      <section aria-labelledby="reject-title" className="space-y-2 rounded-xl bg-muted/50 p-4">
        <h3 id="reject-title" className="font-medium text-sm">
          {t("reject.title", { name: row.section.name })}
        </h3>
        <div className="space-y-1.5">
          <Label htmlFor="evidence-reason">{t("reject.label")}</Label>
          <Textarea
            id="evidence-reason"
            rows={3}
            maxLength={REVIEW_REASON_MAX}
            value={draft.reason}
            aria-invalid={reasonError ? true : undefined}
            aria-describedby="evidence-reason-hint"
            onChange={(event) => patchDraft({ reason: event.target.value })}
          />
          <div id="evidence-reason-hint" className="flex justify-between gap-3 text-xs">
            {reasonError ? (
              <span role="alert" className="text-destructive">
                {reasonError}
              </span>
            ) : (
              <span className="text-muted-foreground">
                {byUnion ? t("reject.hintUnion") : t("reject.hintField")}
              </span>
            )}
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {draft.reason.length}/{REVIEW_REASON_MAX}
            </span>
          </div>
        </div>
      </section>
    );
  }

  function formBody(row: Row) {
    const max = row.section.max_points ?? 0;
    const inUnion = row.state === "awaitingUnion" || row.state === "preapproved";
    if (row.state === "toEvaluate") {
      if (draft.rejecting && mayEvaluate) return rejectBox(row, false);
      return (
        <section aria-labelledby="validate-title" className="space-y-3 rounded-xl bg-muted/50 p-4">
          <h3 id="validate-title" className="font-medium text-sm">
            {t("form.title")}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="evidence-points" className="sr-only">
              {t("form.points")}
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="evidence-points"
                type="number"
                inputMode="numeric"
                min={0}
                max={max}
                step={1}
                value={draft.points}
                onChange={(event) => patchDraft({ points: event.target.value })}
                aria-invalid={pointsError ? true : undefined}
                aria-describedby="evidence-points-hint"
                className="w-28 tabular-nums"
                {...gate(mayEvaluate)}
              />
              <span className="text-muted-foreground text-sm tabular-nums">
                {t("form.of", { max: points(max) })}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              {...gate(mayEvaluate)}
              onClick={() => patchDraft({ points: String(max) })}
            >
              {t("form.quickMax", { max: points(max) })}
            </Button>
          </div>
          <p
            id="evidence-points-hint"
            role={pointsError ? "alert" : undefined}
            className={pointsError ? "text-destructive text-xs" : "text-muted-foreground text-xs"}
          >
            {pointsError ?? t.rich("form.range", { max: points(max), b: (chunks) => <b>{chunks}</b> })}
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="evidence-notes">{t("form.notes")}</Label>
            <Textarea
              id="evidence-notes"
              rows={3}
              maxLength={500}
              value={draft.notes}
              onChange={(event) => patchDraft({ notes: event.target.value })}
              {...gate(mayEvaluate)}
            />
            <div className="flex justify-between gap-3 text-muted-foreground text-xs">
              <span>{t("form.notesHint")}</span>
              <span className="tabular-nums">{draft.notes.length}/500</span>
            </div>
          </div>
        </section>
      );
    }
    if (inUnion) {
      return (
        <div className="space-y-4">
          {result(row)}
          {draft.rejecting && mayConfirm ? (
            rejectBox(row, true)
          ) : (
            <section aria-label={t("union.title")} className="space-y-1">
              <h3 className="font-medium text-muted-foreground text-sm">{t("union.title")}</h3>
              <p className="text-muted-foreground text-sm">
                {canConfirmUnion ? t("union.helpCan") : t("union.helpCannot")}
              </p>
            </section>
          )}
        </div>
      );
    }
    return result(row);
  }

  function foot(row: Row): React.ReactNode {
    const inUnion = row.state === "awaitingUnion" || row.state === "preapproved";
    const reopenButton =
      canReopenState(row.state) ? (
        <Button
          type="button"
          variant="outline"
          {...gate(mayEvaluate)}
          onClick={() => setReopenOpen(true)}
        >
          {t("reopen.action")}
        </Button>
      ) : null;
    const rejectingNow =
      draft.rejecting && ((row.state === "toEvaluate" && mayEvaluate) || (inUnion && mayConfirm));
    if (rejectingNow) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="destructive-solid"
            loading={busy === "reject"}
            onClick={() => void reject()}
          >
            {t("reject.confirm")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={busy === "reject"}
            onClick={() => patchDraft({ rejecting: false, attempted: false })}
          >
            {t("reject.cancel")}
          </Button>
        </div>
      );
    }
    if (row.state === "toEvaluate") {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            loading={busy === "save"}
            {...gate(mayEvaluate)}
            onClick={() => void validate()}
          >
            {t("form.saveNext")}
          </Button>
          <Button
            type="button"
            variant="outline"
            {...gate(mayEvaluate)}
            onClick={() => patchDraft({ rejecting: true, attempted: false })}
          >
            {t("form.reject")}
          </Button>
          <span className="text-muted-foreground text-xs sm:ml-auto">
            {requiresUnion ? t("form.footUnion") : t("form.footDone")}
          </span>
        </div>
      );
    }
    if (inUnion) {
      return (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            loading={busy === "union"}
            {...gate(mayConfirm)}
            onClick={() => void confirmUnion()}
          >
            {t("union.confirm")}
          </Button>
          <Button
            type="button"
            variant="outline"
            {...gate(mayConfirm)}
            onClick={() => patchDraft({ rejecting: true, attempted: false })}
          >
            {t("union.reject")}
          </Button>
          <span className="sm:ml-auto">{reopenButton}</span>
        </div>
      );
    }
    if (row.state === "validated" || row.state === "rejected") {
      return (
        <div className="flex flex-wrap items-center gap-3">
          {reopenButton}
          <span className="text-muted-foreground text-xs">
            {row.state === "validated" ? t("reopen.hintValidated") : t("reopen.hintRejected")}
          </span>
        </div>
      );
    }
    return null;
  }

  function panel(row: Row) {
    const max = row.section.max_points ?? 0;
    const history = historyOf(row.section);
    const validatedAt = [...history].reverse().find((event) => event.event === "validated")?.created_at;
    const sent = sentAt(row.section);
    const sinceText =
      row.state === "toEvaluate" && sent
        ? t("panel.sent", { ago: agoLabel(sent) })
        : (row.state === "awaitingUnion" || row.state === "preapproved") && (validatedAt ?? sent)
          ? t("panel.fieldValidated", { ago: agoLabel((validatedAt ?? sent) as string) })
          : null;
    return (
      <section aria-labelledby="evidence-panel-title" className="flex min-w-0 flex-col">
        <div className="space-y-1.5 border-b p-4">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-2 lg:hidden"
              onClick={() => setPanelOpen(false)}
            >
              <ChevronLeft className="size-4" aria-hidden />
              {t("backToList")}
            </Button>
            <span className="ml-auto flex items-center gap-1 text-muted-foreground text-xs tabular-nums">
              {t("panel.of", { current: selectedIndex + 1, total: rows.length })}
              <span className="max-lg:hidden">
                {" · "}
                <kbd className="rounded border px-1 font-sans">j</kbd>{" "}
                <kbd className="rounded border px-1 font-sans">k</kbd>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("panel.previous")}
                aria-keyshortcuts="k"
                disabled={selectedIndex <= 0}
                onClick={() => walk.current(-1, 0)}
              >
                <ChevronUp className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("panel.next")}
                aria-keyshortcuts="j"
                disabled={selectedIndex >= rows.length - 1}
                onClick={() => walk.current(1, 0)}
              >
                <ChevronDown className="size-4" aria-hidden />
              </Button>
            </span>
          </div>
          <p className="text-muted-foreground text-xs lg:hidden">{title}</p>
          <h2
            id="evidence-panel-title"
            ref={titleRef}
            tabIndex={-1}
            className="scroll-mt-24 font-semibold text-lg tracking-tight outline-none"
          >
            {row.section.name}
          </h2>
          <p className="text-[13px] text-muted-foreground tabular-nums">
            {t("panel.subtitle", {
              current: selectedIndex + 1,
              total: rows.length,
              required: String(row.section.required),
              points: points(max),
            })}
          </p>
          {row.section.description ? (
            <p className="text-muted-foreground text-sm">{row.section.description}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
            <SectionStateChip state={row.state} />
            {sinceText ? <span>{sinceText}</span> : null}
            <span>{t("panel.evidenceCount", { count: row.section.evidences.length })}</span>
          </div>
        </div>
        <div className="space-y-5 p-4">
          {evidenceBlock(row)}
          {formBody(row)}
          <SectionHistory
            events={history}
            formatDate={(iso) => shortDate(iso)}
            organizations={{
              local_field: club?.local_field?.name ?? null,
              union: club?.local_field?.union?.name ?? null,
            }}
          />
        </div>
      </section>
    );
  }

  const selectedFoot = selected ? foot(selected) : null;
  const closeLost = [
    impact.missingRequired > 0 ? t("close.lostRequired", { count: impact.missingRequired }) : null,
    impact.rejected > 0 ? t("close.lostRejected", { count: impact.rejected }) : null,
    impact.missingOptional > 0 ? t("close.lostOptional", { count: impact.missingOptional }) : null,
  ].filter(Boolean) as string[];
  const dangerClose = impact.missingRequired > 0 || impact.rejected > 0;
  const pastDue = left !== null && left < 0;
  const readerOnly = !canEvaluate && !canConfirmUnion;

  // Below 1024px, with the panel open, only the panel shows (the panel brings its own «Volver»).
  const hideWhenPanel = cn(panelOpen && "max-lg:hidden");

  return (
    <div className="space-y-4">
      <div className={cn("space-y-4", hideWhenPanel)}>
        <DetailHeader
          breadcrumbs={[
            { label: tTitle("titleList"), href: CLUBS_EVIDENCE_FOLDERS_BASE },
            { label: clubName },
          ]}
          media={
            logoSrc ? (
              <Image
                src={logoSrc}
                alt=""
                width={48}
                height={48}
                className="object-contain"
                style={{ height: 48, width: "auto" }}
              />
            ) : undefined
          }
          title={title}
          subtitle={t("header.subtitle", {
            field: club?.local_field?.name ?? "—",
            template: folder.template?.name ?? "—",
            status: tFolders(`statusBadge.${folder.status}`),
          })}
          actions={
            <>
              {canViewScreen("clubs-evidence-folders-templates") ? (
                <Button asChild variant="ghost" size="sm">
                  <Link href={CLUBS_EVIDENCE_FOLDERS_TEMPLATES}>{t("header.viewTemplate")}</Link>
                </Button>
              ) : null}
              <Button
                type="button"
                {...gate(canEvaluate && closable && !closed)}
                onClick={() => setCloseOpen(true)}
              >
                <Lock className="size-4" aria-hidden />
                {t("close.action")}
              </Button>
            </>
          }
        />

        {situation ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <StatusBadge
              intent={SITUATION_INTENT[situation]}
              size="xs"
              label={tQueue(`tabs.${situation}`)}
            />
            <span>{situationText(situation)}</span>
          </div>
        ) : null}

        <FolderStats
          label={t("stats.label")}
          items={[
            {
              label: t("stats.points"),
              value: (
                <>
                  {points(earned)}
                  <small className="font-normal text-muted-foreground text-[13px]">
                    {" "}
                    {t("stats.pointsOf", { max: points(maxTotal) })}
                  </small>
                </>
              ),
              ...(minimum > 0 && gap > 0
                ? {
                    note: closed
                      ? t("stats.missedMinimum")
                      : t("stats.gap", { gap: points(gap) }),
                    warn: true,
                  }
                : {}),
            },
            {
              label: t("stats.sections"),
              value: (
                <>
                  {evaluatedCount}
                  <small className="font-normal text-muted-foreground text-[13px]">
                    {" "}
                    {t("stats.evaluatedOf", { total: rows.length })}
                  </small>
                </>
              ),
              ...(waitingCount > 0 ? { note: t("stats.waitingUnion", { count: waitingCount }) } : {}),
            },
            { label: t("stats.minimum"), value: points(minimum), note: t("stats.fromTemplate") },
            {
              label: t("stats.deadline"),
              value: closed
                ? folder.closed_at
                  ? shortDate(folder.closed_at)
                  : "—"
                : folder.closing_date
                  ? shortDate(folder.closing_date)
                  : "—",
              ...(closed
                ? { note: t("stats.closedOn") }
                : left === null
                  ? {}
                  : { note: pastDue ? t("stats.pastDue") : left === 0 ? t("stats.dueToday") : t("stats.daysLeft", { count: left }) }),
            },
          ]}
        />

      </div>

      {stale ? <StaleDataNotice at={stale.at} onRetry={() => void refetch()} /> : null}

      <SplitInbox
        items={rows}
        getId={(row) => row.section.section_id}
        selectedId={effectiveId}
        onSelect={(id) => select(id, { open: true })}
        listLabel={t("listLabel")}
        emptyTitle={t("empty.title")}
        emptyDescription={t("empty.description")}
        {...(canViewScreen("clubs-evidence-folders-templates")
          ? {
              emptyAction: (
                <Button asChild variant="outline" size="sm">
                  <Link href={CLUBS_EVIDENCE_FOLDERS_TEMPLATES}>{t("empty.viewTemplates")}</Link>
                </Button>
              ),
            }
          : {})}
        listHeader={
          <div className="flex items-baseline justify-between gap-2 border-b px-4 pt-3 pb-2">
            <h2 className="font-semibold text-sm">
              {t("stats.sections")}{" "}
              <span className="font-normal text-muted-foreground tabular-nums">{rows.length}</span>
            </h2>
            <small className="text-muted-foreground text-xs tabular-nums">
              {t("listSummary", { done: evaluatedCount, total: rows.length })}
            </small>
          </div>
        }
        showIndex={false}
        mobilePane={panelOpen ? "detail" : "list"}
        detailClassName="p-0"
        renderItem={(row) => (
          <div className="space-y-1.5">
            <p className="font-medium text-sm">{row.section.name}</p>
            <div className="flex items-center gap-2">
              <SectionStateChip state={row.state} />
              <span className="ml-auto whitespace-nowrap text-muted-foreground text-xs tabular-nums">
                {rowPoints(row)}
              </span>
              <span
                className="inline-flex min-w-8 items-center justify-end gap-1 text-muted-foreground text-xs tabular-nums"
                title={t("row.evidences", { count: row.section.evidences.length })}
              >
                <ImageIcon className="size-3.5" aria-hidden />
                {row.section.evidences.length}
                <span className="sr-only"> {t("row.evidencesWord")}</span>
              </span>
            </div>
          </div>
        )}
        detail={selected ? panel(selected) : null}
        footer={selectedFoot ?? undefined}
      />

      <p className={cn("flex items-start gap-2 text-muted-foreground text-xs", hideWhenPanel)}>
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>{readerOnly ? `${t("footnote")} ${t("footnoteReadOnly")}` : t("footnote")}</span>
      </p>

      <ConfirmDialog
        open={reopenOpen}
        onOpenChange={setReopenOpen}
        title={t("reopen.title", { name: selected?.section.name ?? "" })}
        description={
          (selected?.evaluation?.earned_points ?? 0) > 0 && selected?.state !== "rejected"
            ? t("reopen.descriptionPoints", { points: points(selected?.evaluation?.earned_points ?? 0) })
            : t("reopen.description")
        }
        confirmLabel={t("reopen.confirm")}
        onConfirm={reopen}
      />

      <ConfirmDialog
        open={closeOpen}
        onOpenChange={setCloseOpen}
        title={t("close.title", { name: title })}
        description={
          <>
            {t.rich("close.description", {
              earned: points(earned),
              max: points(maxTotal),
              min: points(minimum),
              b: (chunks) => <b>{chunks}</b>,
            })}
            {closeLost.length > 0
              ? ` ${pastDue && situation === "con_el_club" ? `${t("close.pastDue", { date: folder.closing_date ? shortDate(folder.closing_date) : "—" })} ` : ""}${t("close.lost", { list: closeLost.join(", ") })}`
              : ""}{" "}
            {t("close.irreversible")}
          </>
        }
        confirmLabel={t("close.action")}
        tone={dangerClose ? "destructive" : "default"}
        onConfirm={close}
      />
    </div>
  );
}
