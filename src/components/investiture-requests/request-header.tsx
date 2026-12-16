"use client";

import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { SectionLogo } from "@/components/materials/section-logo";
import { Badge } from "@/components/ui/badge";
import type { InvestitureRequest, InvestitureRequestPerson } from "@/lib/api/investiture-requests";
import {
  instantDay,
  countPeople,
  daysBetween,
  daysSincePresented,
  resolvedParts,
  type WindowStatus,
} from "./agenda-model";
import { ClassInsignia } from "./class-insignia";
import { classGroups } from "./detail-model";
import type { useDayLabels } from "./use-day-labels";
import { WARNING_TEXT } from "./window-meter";

type DayLabels = ReturnType<typeof useDayLabels>;

const bold = (chunks: ReactNode) => <strong className="font-semibold text-foreground">{chunks}</strong>;

/**
 * The object header: the section's logo, «Club · Sección», who presented and
 * when, one sentence with what is urgent, and the classes in the request.
 */
export function RequestHeader({
  title,
  request,
  people,
  today,
  window,
  nearest,
  labels,
}: {
  title: string;
  request: InvestitureRequest;
  /** The people as the page shows them now (with what was resolved in this visit). */
  people: InvestitureRequestPerson[];
  today: string;
  window: WindowStatus | null;
  /** Nearest investiture still to decide (or the nearest of all once resolved). */
  nearest: string | null;
  labels: DayLabels;
}) {
  const t = useTranslations("queues.investitures.detail");
  const tList = useTranslations("queues.investitures.list");

  const pending = people.filter((person) => person.status === "PENDING").length;
  const presented = request.created_by;
  const role =
    presented?.club_role === "director"
      ? t("clubRole.director")
      : presented?.club_role === "secretary"
        ? t("clubRole.secretary")
        : presented?.club_role === "secretary-treasurer"
          ? t("clubRole.secretary_treasurer")
          : null;
  const created = instantDay(request.created_at);
  const ago = daysSincePresented(request.created_at, today);

  const meta = [
    request.district_name ? t("header.district", { district: request.district_name }) : null,
    presented?.name
      ? t("header.presented", {
          name: presented.name,
          role: role ?? "none",
          hasDate: created ? "yes" : "no",
          date: created ? labels.short(created) : "",
          ago: ago !== null ? tList("cells.ago", { days: ago }) : "",
        })
      : null,
    t("header.people", { count: people.length }),
  ].filter((part): part is string => part !== null);

  const groups = classGroups(people);

  return (
    <section
      aria-labelledby="investiture-title"
      className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 rounded-xl border bg-card p-3.5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-5 sm:py-[18px]"
    >
      <span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-xl bg-muted sm:row-span-2 sm:row-start-1 sm:size-16"
      >
        <span className="sm:hidden">
          <SectionLogo clubTypeName={request.section_name} size={32} />
        </span>
        <span className="hidden sm:block">
          <SectionLogo clubTypeName={request.section_name} size={40} />
        </span>
      </span>
      <div className="min-w-0 sm:row-start-1">
        <h1 id="investiture-title" className="break-words font-semibold text-xl text-foreground tracking-tight sm:text-2xl">
          {title}
        </h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground leading-[18px] tabular-nums">{meta.join(" · ")}</p>
      </div>
      {pending === 0 ? (
        <div className="col-span-full flex sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:justify-end">
          <Badge variant="soft-success">
            <CheckCircle2 aria-hidden="true" />
            {t("header.resolvedChip")}
          </Badge>
        </div>
      ) : null}
      <p className="col-span-full mt-1.5 text-sm text-muted-foreground leading-5 sm:col-span-2 sm:col-start-2 sm:row-start-2 sm:text-[15px] sm:leading-[22px]">
        {pending > 0 ? (
          <PendingLead
            pending={pending}
            today={today}
            window={window}
            nearest={nearest}
            labels={labels}
          />
        ) : (
          t.rich("lead.resolved", { summary: resolvedSummary(request, people, tList), b: bold })
        )}
      </p>
      <ul
        aria-label={t("header.classes")}
        className="col-span-full mt-3.5 flex flex-wrap gap-x-6 gap-y-2.5 border-t pt-3.5"
      >
        {groups.map((group) => (
          <li key={group.name ?? ""} className="flex items-center gap-2">
            <ClassInsignia className={group.name} size="sm" />
            <span className="flex flex-col leading-4">
              <b className="font-medium text-[13px]">{group.name ?? t("person.noClass")}</b>
              <small className="text-muted-foreground text-xs">
                {group.pending > 0
                  ? t("header.classPending", { count: group.pending })
                  : t("header.classResolved", { count: group.total })}
              </small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function resolvedSummary(
  request: InvestitureRequest,
  people: InvestitureRequestPerson[],
  tList: ReturnType<typeof useTranslations<"queues.investitures.list">>,
): string {
  const parts = resolvedParts(countPeople({ ...request, people })).map((part) => {
    switch (part.key) {
      case "invested":
        return tList("cells.result.invested", { count: part.count });
      case "rejected":
        return tList("cells.result.rejected", { count: part.count });
      case "system":
        return tList("cells.result.system", { count: part.count });
      case "removed":
        return tList("cells.result.removed", { count: part.count });
      default:
        return tList("cells.result.closedYear", { count: part.count });
    }
  });
  return parts.join(" · ");
}

/** «6 personas esperan tu decisión · la primera investidura es mañana, mié 16 dic · la ventana cierra en 5 días». */
function PendingLead({
  pending,
  today,
  window,
  nearest,
  labels,
}: {
  pending: number;
  today: string;
  window: WindowStatus | null;
  nearest: string | null;
  labels: DayLabels;
}) {
  const t = useTranslations("queues.investitures.detail.lead");
  const parts: ReactNode[] = [t.rich("people", { count: pending, b: bold })];

  if (nearest) {
    const offset = daysBetween(today, nearest);
    if (offset < 0) {
      parts.push(
        <span className="font-medium text-destructive">{t("firstPast", { date: labels.short(nearest) })}</span>,
      );
    } else if (offset <= 1) {
      parts.push(t.rich("firstSoon", { rel: labels.rel(offset), date: labels.short(nearest), b: bold }));
    } else {
      parts.push(t.rich("first", { date: labels.short(nearest), b: bold }));
    }
  }

  if (window) {
    if (window.kind === "closed") {
      parts.push(<span className="font-medium text-destructive">{t("windowClosed", { date: labels.month(window.end) })}</span>);
    } else if (window.kind === "closing") {
      parts.push(<span className={WARNING_TEXT}>{t("windowClosing", { left: window.left })}</span>);
    } else if (window.kind === "not_started") {
      parts.push(t("windowNotStarted", { date: labels.month(window.start) }));
    } else if (window.end) {
      parts.push(t("windowOpen", { date: labels.month(window.end) }));
    }
  }

  return (
    <>
      {parts.map((part, index) => (
        <span key={index}>
          {index > 0 ? " · " : null}
          {part}
        </span>
      ))}
    </>
  );
}
