"use client";

import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  MinusCircle,
  RotateCcw,
  Send,
  XCircle,
} from "lucide-react";
import type { ReactNode } from "react";
import { StatusBadge, type StatusIntent } from "@/components/ui/status-badge";
import type {
  FolderSectionWithEvidences,
  SectionHistoryEvent,
} from "@/lib/api/annual-folders";
import type { SectionState } from "@/lib/evidence-folders/section-state";
import { cn } from "@/lib/utils";

/** One chip per section state, the same on the list and on the panel. */
const STATE_INTENT: Record<SectionState, StatusIntent> = {
  notSent: "neutral",
  toEvaluate: "info",
  awaitingUnion: "warning",
  preapproved: "warning",
  validated: "success",
  rejected: "destructive",
  closedYear: "neutral",
};

type StateLabelKey = "notSent" | "toEvaluate" | "inUnion" | "validated" | "rejected" | "closedYear";

const STATE_LABEL_KEY: Record<SectionState, StateLabelKey> = {
  notSent: "notSent",
  toEvaluate: "toEvaluate",
  awaitingUnion: "inUnion",
  preapproved: "inUnion",
  validated: "validated",
  rejected: "rejected",
  closedYear: "closedYear",
};

export function SectionStateChip({ state }: { state: SectionState }) {
  const t = useTranslations("evaluation.evidence.review.state");
  return (
    <StatusBadge intent={STATE_INTENT[state]} size="xs" label={t(STATE_LABEL_KEY[state])} />
  );
}

export type StatItem = {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  warn?: boolean;
};

/** Four facts of the folder: Puntos, Apartados, Mínimo, Plazo. */
export function FolderStats({ items, label }: { items: StatItem[]; label: string }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid grid-cols-2 overflow-hidden rounded-xl bg-card shadow-card lg:grid-cols-4"
    >
      {items.map((item, index) => (
        <div
          key={item.label}
          className={cn(
            "flex min-w-0 flex-col gap-0.5 px-4 py-2.5",
            index % 2 === 1 && "border-l",
            index >= 2 && "border-t lg:border-t-0",
            index >= 1 && "lg:border-l",
          )}
        >
          <span className="text-xs text-muted-foreground">{item.label}</span>
          <b className="whitespace-nowrap font-semibold text-xl tabular-nums tracking-tight">
            {item.value}
          </b>
          {item.note ? (
            <small className={cn("text-xs", item.warn ? "text-warning" : "text-muted-foreground")}>
              {item.note}
            </small>
          ) : null}
        </div>
      ))}
    </div>
  );
}

const EVENT_ICON = {
  submitted: Send,
  validated: CheckCircle2,
  confirmed: CheckCircle2,
  rejected: XCircle,
  reopened: RotateCcw,
} as const;

const REASON_PREVIEW = 120;

function cut(text: string, max = REASON_PREVIEW): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Events in the order they happened; falls back to the submission date. */
export function historyOf(section: FolderSectionWithEvidences): SectionHistoryEvent[] {
  if (section.history && section.history.length > 0) {
    return [...section.history].sort((a, b) => a.created_at.localeCompare(b.created_at));
  }
  const submittedAt = section.submission?.submitted_at;
  if (!section.history && submittedAt) {
    return [
      {
        event: "submitted",
        level: "club",
        actor: null,
        earned_points: null,
        reason: null,
        created_at: submittedAt,
      },
    ];
  }
  return [];
}

/**
 * «Historial del apartado»: who sent, validated, confirmed, rejected or
 * reopened it, with level, points and reason. A plain list, not a timeline.
 */
export function SectionHistory({
  events,
  formatDate,
  organizations,
}: {
  events: readonly SectionHistoryEvent[];
  formatDate: (iso: string) => string;
  /** Names of the local field and union of the folder: shown as «(Unión X)» instead of the bare level. */
  organizations?: { local_field?: string | null; union?: string | null };
}) {
  const t = useTranslations("evaluation.evidence.review.history");
  if (events.length === 0) return null;
  return (
    <section aria-label={t("title")} className="space-y-2">
      <h3 className="font-medium text-muted-foreground text-sm">{t("title")}</h3>
      <ul className="space-y-1.5">
        {events.map((event, index) => {
          const Icon = EVENT_ICON[event.event] ?? MinusCircle;
          const name = event.actor?.name ?? t("anonymous");
          const bad = event.event === "rejected";
          const organization =
            event.level === "union"
              ? organizations?.union
              : event.level === "local_field"
                ? organizations?.local_field
                : null;
          const key =
            event.event === "rejected" && !event.reason?.trim() ? "rejectedNoReason" : event.event;
          return (
            <li
              key={`${event.created_at}-${index}`}
              className={cn(
                "flex items-start gap-2 text-sm",
                bad && "text-destructive",
              )}
            >
              <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                {t.rich(`event.${key}`, {
                  name,
                  level: organization || t(`level.${event.level}`),
                  points: event.earned_points ?? 0,
                  reason: cut(event.reason ?? ""),
                  b: (chunks) => <b className="font-semibold">{chunks}</b>,
                })}
                {" · "}
                {formatDate(event.created_at)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
