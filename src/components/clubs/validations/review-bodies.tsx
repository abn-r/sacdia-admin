"use client";

import { AlertTriangle, ArrowRight, Check, ChevronDown, Clock, RotateCcw, XCircle, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { errorStateFromError } from "@/lib/api/error-state";
import type {
  EvidenceDetail,
  EvidenceFile,
  EvidenceHistoryEntry,
  HonorReviewPacket,
  PendingClassItem,
  PendingHonorItem,
  ResolvedDecision,
} from "@/lib/api/evidence-review";
import type { HonorInstructorProposal } from "@/lib/api/honor-instructor-proposals";
import { useFormatDate } from "@/lib/format-locale";
import type { ReviewFile } from "@/lib/evidence-review/files";
import { QUEUE_SLA_DAYS } from "@/lib/review-queues/timing";
import { cn } from "@/lib/utils";

import { FileGallery, FileThumb } from "./evidence-files";
import { daysLeft, daysSince, InstructorName, useAgoLabel, useShortDate } from "./review-bits";

// ─── Shared pieces ────────────────────────────────────────────────────────────

export function Section({
  title,
  aside,
  label,
  children,
}: {
  title: string;
  aside?: ReactNode;
  label?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={label ?? title} className="space-y-2.5">
      <h3 className="flex items-baseline gap-2 text-sm font-semibold tracking-tight">
        {title}
        {aside ? <span className="text-xs font-normal text-muted-foreground">{aside}</span> : null}
      </h3>
      {children}
    </section>
  );
}

export function FactRows({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y rounded-lg border">
      {rows.map((row) => (
        <div key={row.label} className="flex items-baseline justify-between gap-4 px-3 py-2 text-sm">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="text-right font-medium">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One line with the current state: late, days left or (proposals) age only. Never a fixed timeline. */
export function StateLine({
  tone = "neutral",
  icon,
  children,
}: {
  tone?: "neutral" | "late" | "prev";
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm",
        tone === "late" && "bg-warning/10 text-foreground",
        tone === "prev" && "bg-destructive/10 text-foreground",
        tone === "neutral" && "bg-muted/50 text-muted-foreground",
      )}
    >
      <span className="mt-0.5 shrink-0" aria-hidden="true">
        {icon}
      </span>
      <span>{children}</span>
    </p>
  );
}

export function PendingStateLine({ item }: { item: PendingHonorItem | PendingClassItem }) {
  const t = useTranslations("queues.classes.state");
  const ago = useAgoLabel();
  const date = useShortDate();
  const days = daysSince(item.submitted_at);
  const sent = date(item.submitted_at);
  if (item.is_late) {
    return (
      <StateLine tone="late" icon={<Clock className="size-4 text-warning" />}>
        <b>{t("late", { days: QUEUE_SLA_DAYS.honors ?? 7 })}</b> {t("sentOn", { date: sent, ago: ago(days).toLowerCase() })}
      </StateLine>
    );
  }
  const left = daysLeft(item.due_at);
  return (
    <StateLine icon={<Clock className="size-4" />}>
      {t("sentOn", { date: sent, ago: ago(days).toLowerCase() })}
      {left === null ? "" : ` ${t("left", { count: left })}`}
    </StateLine>
  );
}

export function ProposalStateLine({ item }: { item: HonorInstructorProposal }) {
  const t = useTranslations("queues.classes.state");
  const ago = useAgoLabel();
  const date = useShortDate();
  return (
    <StateLine icon={<Clock className="size-4" />}>
      {t("proposed", {
        by: item.member?.display_name ?? "—",
        date: date(item.created_at),
        ago: ago(daysSince(item.created_at)).toLowerCase(),
      })}
    </StateLine>
  );
}

// ─── History ──────────────────────────────────────────────────────────────────

/** Latest rejection that came before the current submission, when the item was sent again. */
export function previousRejection(
  history: EvidenceHistoryEntry[] | undefined,
  submittedAt: string | null,
): EvidenceHistoryEntry | null {
  if (!history || !submittedAt) return null;
  const sent = new Date(submittedAt).getTime();
  const earlier = history.filter(
    (entry) => entry.action === "REJECTED" && new Date(entry.created_at).getTime() < sent,
  );
  return earlier.length > 0 ? (earlier[earlier.length - 1] ?? null) : null;
}

export function PreviousRejection({ entry, member }: { entry: EvidenceHistoryEntry; member: string }) {
  const t = useTranslations("queues.classes.state");
  const date = useShortDate();
  return (
    <StateLine tone="prev" icon={<RotateCcw className="size-4 text-destructive" />}>
      {t("previouslyRejected", {
        by: entry.performed_by_name ?? "—",
        date: date(entry.created_at),
        reason: entry.comment ?? "",
        name: member.split(" ")[0] ?? member,
      })}
    </StateLine>
  );
}

export function HistorySection({
  entries,
  loading,
  minimum = 2,
}: {
  entries: EvidenceHistoryEntry[] | undefined;
  loading: boolean;
  /** Entries needed before the disclosure is worth showing. */
  minimum?: number;
}) {
  const t = useTranslations("queues.classes.history");
  const date = useShortDate();
  if (loading) return <Skeleton className="h-5 w-40" />;
  if (!entries || entries.length < minimum) return null;
  return (
    <Collapsible className="group/history">
      <CollapsibleTrigger className="flex items-center gap-1 text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">
        {t("show", { count: entries.length })}
        <ChevronDown className="size-4 transition-transform group-data-[state=open]/history:rotate-180" aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-2 space-y-2 text-sm">
          {entries.map((entry, index) => {
            const rejected = entry.action === "REJECTED";
            const approved = entry.action === "APPROVED";
            const by = entry.performed_by_name ?? "—";
            return (
              <li key={`${entry.created_at}-${index}`} className="flex items-start gap-2">
                {rejected ? (
                  <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
                ) : approved ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                ) : (
                  <ArrowRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                <span>
                  <b className="font-medium">
                    {rejected ? t("rejected") : approved ? t("approved") : entry.action === "SUBMITTED" ? t("submitted") : entry.action}
                  </b>{" "}
                  {t("by", { name: by })} · {date(entry.created_at)}
                  {entry.comment ? <small className="block text-muted-foreground">«{entry.comment}»</small> : null}
                </span>
              </li>
            );
          })}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

// ─── Honor ────────────────────────────────────────────────────────────────────

export type HonorFiles = {
  files: ReviewFile[];
  /** Indexes in `files` per requirement id. */
  byRequirement: Map<number, number[]>;
  general: number[];
  format: number | null;
};

export function buildHonorFiles(
  packet: HonorReviewPacket | undefined,
  labels: { requirement: (number: string, text: string) => string; general: string; format: string },
): HonorFiles {
  const out: HonorFiles = { files: [], byRequirement: new Map(), general: [], format: null };
  if (!packet) return out;
  const push = (file: EvidenceFile, caption: string) => {
    out.files.push({ file, caption });
    return out.files.length - 1;
  };
  for (const requirement of packet.requirements) {
    const caption = labels.requirement(requirement.full_label || requirement.display_label || requirement.requirement_number, requirement.requirement_text);
    out.byRequirement.set(
      requirement.requirement_id,
      requirement.evidences.map((file) => push(file, caption)),
    );
  }
  // Files that belong to no requirement (older submissions, loose uploads).
  const inRequirements = new Set(out.files.map((entry) => entry.file.evidence_file_id));
  for (const file of packet.general_files) {
    if (!inRequirements.has(file.evidence_file_id)) out.general.push(push(file, labels.general));
  }
  if (packet.completed_format_file) out.format = push(packet.completed_format_file, labels.format);
  return out;
}

export function DetailBlock({
  loading,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-busy="true">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (error) {
    const state = errorStateFromError(error);
    return <ErrorState variant="inline" kind={state.kind} {...(state.detail ? { detail: state.detail } : {})} onRetry={onRetry} />;
  }
  return <>{children}</>;
}

export function HonorBody({
  row,
  detail,
  onOpenFile,
  files,
}: {
  row: PendingHonorItem;
  detail: EvidenceDetail;
  files: HonorFiles;
  onOpenFile: (index: number) => void;
}) {
  const t = useTranslations("queues.classes.honorSheet");
  const date = useFormatDate();
  const packet = detail.honor_review_packet;
  const requirements = packet?.requirements ?? [];
  const total = packet?.progress.total_requirements ?? row.requirements_total;
  const done = packet?.progress.completed_count ?? row.requirements_completed;
  const missing = Math.max(0, total - done);
  const byId = new Map(requirements.map((requirement) => [requirement.requirement_id, requirement]));
  const parentIds = new Set(requirements.map((requirement) => requirement.parent_id));
  const missingItem = requirements.find(
    (requirement) => !requirement.completed && !requirement.optional && !parentIds.has(requirement.requirement_id),
  );
  // Any other sub-item of a «choose N» group would do: name the group.
  const missingParent = missingItem?.parent_id != null ? byId.get(missingItem.parent_id) : undefined;
  const firstMissing = missingParent?.is_choice_group ? missingParent : missingItem;
  const member = row.member_name.split(" ")[0] ?? row.member_name;
  const instructor = detail.instructor ?? row.instructor;
  const mode = packet?.completion_mode ?? row.completion_mode;
  // Outside the app the requirements are signed on paper, never ticked here.
  const external = mode === "EXTERNAL";

  return (
    <>
      {!external && missing > 0 ? (
        <StateLine tone="late" icon={<AlertTriangle className="size-4 text-warning" />}>
          <b>
            {missing === 1 && firstMissing
              ? t("missingOne", { number: firstMissing.full_label || firstMissing.display_label || firstMissing.requirement_number })
              : t("missingMany", { count: missing })}
          </b>{" "}
          {t("missingHelp")}
        </StateLine>
      ) : null}

      <Section title={t("requirements")} aside={[external ? null : t("doneOf", { done, total }), t("files", { count: files.files.length })].filter(Boolean).join(" · ")}>
        {external ? <p className="text-sm text-muted-foreground">{t("externalNote")}</p> : null}
        {requirements.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noRequirements")}</p>
        ) : (
          <ol className="space-y-3">
            {requirements.map((requirement) => {
              const indexes = files.byRequirement.get(requirement.requirement_id) ?? [];
              const ownLabel = requirement.display_label || requirement.requirement_number;
              const label = requirement.full_label || ownLabel;
              const isSub = requirement.parent_id != null;
              const hasSubItems = parentIds.has(requirement.requirement_id);
              return (
                <li key={requirement.requirement_id} className={cn("flex items-start gap-3", isSub && "ml-9")}>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums",
                      requirement.completed
                        ? "bg-success/15 text-success"
                        : external || requirement.optional
                          ? "bg-muted text-muted-foreground"
                          : "bg-warning/15 text-warning",
                    )}
                  >
                    {requirement.completed ? <Check className="size-3.5" /> : ownLabel}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                    <p>
                      <span className="sr-only">
                        {t("requirementSr", { number: label })}
                        {external ? "" : `${requirement.completed ? t("srDone") : t("srNotMarked")}.`}{" "}
                      </span>
                      {requirement.completed ? (
                        <span aria-hidden="true" className="mr-1.5 font-medium tabular-nums text-muted-foreground">
                          {isSub ? `${ownLabel})` : `${ownLabel}.`}
                        </span>
                      ) : null}
                      {requirement.requirement_text}
                    </p>
                    {external && indexes.length === 0 ? null : hasSubItems && indexes.length === 0 ? null : !external && requirement.optional ? (
                      <p className="text-xs text-muted-foreground">{t("notNeeded")}</p>
                    ) : !external && !requirement.completed && !hasSubItems ? (
                      <p className="flex items-center gap-1 text-xs text-warning">
                        <AlertTriangle className="size-3" aria-hidden="true" />
                        {t("notMarked", { name: member })}
                      </p>
                    ) : indexes.length > 0 ? (
                      <FileGallery
                        label={t("requirementFiles", { number: label })}
                        onOpen={onOpenFile}
                        files={indexes.map((index) => ({ index, file: files.files[index]!.file }))}
                      />
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {requirement.text_response
                          ? t("doneWritten")
                          : requirement.requires_evidence
                            ? t("doneNoFile")
                            : t("doneWritten")}
                      </p>
                    )}
                    {requirement.completed && requirement.text_response ? (
                      <p className="rounded-md bg-muted/50 px-2.5 py-1.5 text-xs text-muted-foreground">{requirement.text_response}</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Section>

      {files.general.length > 0 ? (
        <Section title={t("general")}>
          <FileGallery
            label={t("general")}
            onOpen={onOpenFile}
            files={files.general.map((index) => ({ index, file: files.files[index]!.file }))}
          />
        </Section>
      ) : null}

      {files.format !== null ? (
        <Section title={t("format")} aside={t("formatAside")}>
          <FileThumb file={files.files[files.format]!.file} onOpen={() => onOpenFile(files.format!)} />
        </Section>
      ) : null}

      <Section title={t("data")}>
        <FactRows
          rows={[
            { label: t("how"), value: t(mode === "IN_APP" ? "howInApp" : mode === "EXTERNAL" ? "howExternal" : "howUndecided") },
            { label: t("instructor"), value: <InstructorName instructor={instructor} /> },
            { label: t("finished"), value: detail.completed_at ? date(detail.completed_at) : "—" },
            { label: t("category"), value: row.honor_category?.name ?? "—" },
          ]}
        />
      </Section>
    </>
  );
}

// ─── Class requirement ────────────────────────────────────────────────────────

export function ClassBody({
  row,
  detail,
  files,
  onOpenFile,
}: {
  row: PendingClassItem;
  detail: EvidenceDetail;
  files: ReviewFile[];
  onOpenFile: (index: number) => void;
}) {
  const t = useTranslations("queues.classes.classSheet");
  const description = detail.entity_description?.trim() || row.entity_description?.trim();
  return (
    <>
      {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      <Section title={t("files")} aside={files.length}>
        {files.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noFiles")}</p>
        ) : (
          <FileGallery
            label={t("files")}
            onOpen={onOpenFile}
            files={files.map((entry, index) => ({ index, file: entry.file }))}
          />
        )}
      </Section>
      <Section title={t("data")}>
        <FactRows
          rows={[
            { label: t("class"), value: row.entity_name ?? "—" },
            { label: t("module"), value: row.module_name ?? "—" },
            { label: t("club"), value: [row.club_name, row.club_type?.name].filter(Boolean).join(" · ") || "—" },
          ]}
        />
      </Section>
    </>
  );
}

// ─── Instructor proposal ──────────────────────────────────────────────────────

export function ProposalBody({ row }: { row: HonorInstructorProposal }) {
  const t = useTranslations("queues.classes.proposalSheet");
  const date = useFormatDate();
  const approvedAt = row.honor?.approved_at ?? row.honor_approved_at;
  return (
    <>
      <Section title={t("title")}>
        <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">{t("current")}</span>
            <InstructorName instructor={row.current_instructor} className="font-medium" />
          </div>
          <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">{t("proposed")}</span>
            <InstructorName instructor={row.proposed_instructor} className="font-medium" />
          </div>
        </div>
        {row.proposed_instructor.kind === "EXTERNAL" ? (
          <p className="text-xs text-muted-foreground">{t("externalNote")}</p>
        ) : null}
      </Section>
      <Section title={t("data")}>
        <FactRows
          rows={[
            { label: t("approvedOn"), value: approvedAt ? date(approvedAt) : "—" },
            { label: t("category"), value: row.honor?.category?.name ?? "—" },
          ]}
        />
      </Section>
    </>
  );
}

// ─── Resolved ─────────────────────────────────────────────────────────────────

export function ResolvedBody({
  row,
  history,
  historyLoading,
}: {
  row: ResolvedDecision;
  history: EvidenceHistoryEntry[] | undefined;
  historyLoading: boolean;
}) {
  const t = useTranslations("queues.classes.resolvedSheet");
  const date = useShortDate();
  const approved = row.decision === "APPROVED";
  const name = row.member.name.split(" ")[0] ?? row.member.name;
  return (
    <>
      <StateLine
        tone={approved ? "neutral" : "prev"}
        icon={approved ? <CheckCircle2 className="size-4 text-success" /> : <XCircle className="size-4 text-destructive" />}
      >
        <b>{t(approved ? "approved" : "rejected")}</b>{" "}
        {t("by", { name: row.decided_by_name ?? "—", date: date(row.decided_at) })}
        {row.reason ? ` ${t("reason", { reason: row.reason })}` : ""}
      </StateLine>
      {row.kind === "class" ? (
        <Section title={t("requirement")}>
          <FactRows rows={[{ label: t("class"), value: row.what }]} />
        </Section>
      ) : null}
      <p className="text-sm text-muted-foreground">{approved ? t("approvedNote") : t("rejectedNote", { name })}</p>
      {row.kind !== "proposal" ? <HistorySection entries={history} loading={historyLoading} minimum={1} /> : null}
    </>
  );
}
