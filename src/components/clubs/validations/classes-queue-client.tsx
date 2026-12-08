"use client";

import { useTranslations } from "next-intl";
import { HonorInstructorProposalsQueue } from "@/components/honor-instructor-proposals/honor-instructor-proposals-queue";
import { useHonorInstructorProposals } from "@/components/honor-instructor-proposals/use-honor-instructor-proposals";
import { PageHeader } from "@/components/shared/page-header";
import { QueueFinding } from "@/components/review-queues/queue-finding";
import { QUEUE_SLA_DAYS, countLate, queueTiming } from "@/lib/review-queues/timing";
import { UrlTabs, useUrlTab } from "@/components/shared/url-tabs";
import type { PaginatedEvidenceItems } from "@/lib/api/evidence-review";
import type { PendingValidation } from "@/lib/api/validation";
import { EvidenceInboxTab } from "./evidence-inbox-tab";
import type { Loaded } from "./loaded";
import { PendingHonorsTab } from "./pending-honors-tab";
import type { ClassesTab, EvidenceTypeFilter } from "./validation-tabs";

interface ClassesQueueClientProps {
  /** Tabs the user can see, in display order; the first is the default. */
  tabs: ClassesTab[];
  canProposals: boolean;
  pending: Loaded<PendingValidation[]> | null;
  evidence: Loaded<PaginatedEvidenceItems> | null;
  /** Real total of the evidence queue (all types), `undefined` when it could not be loaded. */
  evidenceTotal: number | undefined;
  typeFilter: EvidenceTypeFilter;
}

export function ClassesQueueClient({
  tabs,
  canProposals,
  pending,
  evidence,
  evidenceTotal,
  typeFilter,
}: ClassesQueueClientProps) {
  const t = useTranslations("queues.classes");
  const defaultTab: ClassesTab = tabs[0] ?? "pending";
  const requested = useUrlTab("tab", defaultTab);
  const active = (tabs as string[]).includes(requested) ? (requested as ClassesTab) : defaultTab;

  const proposals = useHonorInstructorProposals(
    { status: "PENDING", page: 1, limit: 20 },
    { enabled: canProposals },
  );

  const counts = {
    pending: pending?.ok ? pending.data.length : undefined,
    evidence: evidenceTotal,
    instructors: canProposals && proposals.data ? proposals.data.total : undefined,
  };

  // The finding is about the active tab: what waits there and, where the queue has a deadline, how much is late.
  const honorsSla = QUEUE_SLA_DAYS.honors;
  const evidenceSla = QUEUE_SLA_DAYS.evidence;
  const lateHonors = pending?.ok
    ? countLate(pending.data, (v) => queueTiming({ sentAt: v.submitted_at }, { slaDays: honorsSla }))
    : 0;
  // Oldest first from the server, so the loaded page holds every late item up to its size.
  const lateEvidence = evidence?.ok
    ? countLate(evidence.data.data, (item) => queueTiming({ sentAt: item.submitted_at }, { slaDays: evidenceSla }))
    : 0;
  const finding =
    active === "pending" ? (
      <QueueFinding pending={counts.pending} late={lateHonors} slaDays={honorsSla} />
    ) : active === "evidence" ? (
      <QueueFinding pending={counts.evidence} late={lateEvidence} slaDays={evidenceSla} />
    ) : active === "instructors" ? (
      <QueueFinding pending={counts.instructors} />
    ) : (
      t("description")
    );

  const labels: Record<ClassesTab, string> = {
    pending: t("tabs.pending"),
    evidence: t("tabs.evidence"),
    instructors: t("tabs.instructors"),
    history: t("tabs.history"),
  };
  const tabCounts: Record<ClassesTab, number | undefined> = {
    pending: counts.pending,
    evidence: counts.evidence,
    instructors: counts.instructors,
    history: undefined,
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={finding} />

      <UrlTabs
        ariaLabel={t("tabsLabel")}
        defaultValue={defaultTab}
        tabs={tabs.map((value) => {
          const count = tabCounts[value];
          return { value, label: labels[value], ...(count !== undefined ? { count } : {}) };
        })}
      />

      {active === "pending" && pending && <PendingHonorsTab result={pending} />}
      {active === "evidence" && evidence && (
        <EvidenceInboxTab key={typeFilter} result={evidence} typeFilter={typeFilter} />
      )}
      {active === "instructors" && <HonorInstructorProposalsQueue mode="pending" />}
      {active === "history" && (
        <div className="space-y-4">
          <p className="max-w-prose text-muted-foreground text-sm">{t("history.note")}</p>
          <HonorInstructorProposalsQueue mode="history" />
        </div>
      )}
    </div>
  );
}
