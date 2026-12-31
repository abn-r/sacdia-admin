import { queueTiming, type QueueTiming } from "@/lib/review-queues/timing";
import type {
  InstitutionalCertificateRequest,
  InstitutionalCertificateRequestDetail,
  InstitutionalCertificateRequestEvent,
} from "@/lib/api/institutional-certificate-requests";

/** A pending request waiting this many days or more reads in the warning colour. */
export const OLD_REQUEST_DAYS = 7;

/** No deadline for these requests: age only. */
export const timingOf = (request: Pick<InstitutionalCertificateRequest, "submitted_at">): QueueTiming =>
  queueTiming({ sentAt: request.submitted_at });

export function isOldRequest(request: Pick<InstitutionalCertificateRequest, "status" | "submitted_at">): boolean {
  if (request.status !== "PENDING_REVIEW") return false;
  const timing = timingOf(request);
  return timing.kind === "age" && timing.days >= OLD_REQUEST_DAYS;
}

/** Whole days since the request was sent; null when the date is unusable. */
export function daysWaiting(submittedAt: string | null | undefined, now: number = Date.now()): number | null {
  const timing = queueTiming({ sentAt: submittedAt }, { now });
  return timing.kind === "age" ? timing.days : null;
}

/** First two words of a full name: "Daniela Ocampo" out of "Daniela Ocampo Ruiz". */
export function shortName(fullName: string): string {
  return fullName.trim().split(/\s+/).slice(0, 2).join(" ");
}

/** First word only: how a rejection addresses the person. */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

/** Calendar year a `YYYY-MM-DD` string starts in. */
export function yearOf(isoDate: string | null | undefined): number | null {
  const match = /^(\d{4})-/.exec(isoDate ?? "");
  return match ? Number(match[1]) : null;
}

export type CotejoKey = "name" | "class" | "date" | "sign";
export const COTEJO_KEYS: readonly CotejoKey[] = ["name", "class", "date", "sign"];
export type CotejoMark = "ok" | "no";
export type CotejoMarks = Partial<Record<CotejoKey, CotejoMark>>;

/** Keys under `institutional_certificate_requests.reasons` for each point that can fail. */
export const COTEJO_REASON_KEY = {
  name: "otherName",
  class: "otherClass",
  date: "differentDate",
  sign: "signature",
} as const satisfies Record<CotejoKey, string>;

/** Points marked "No", in the order the checklist shows them. */
export function failedPoints(marks: CotejoMarks): CotejoKey[] {
  return COTEJO_KEYS.filter((key) => marks[key] === "no");
}

/** Latest event of an action: the comment of the approval lives there. */
export function lastEvent(
  events: readonly InstitutionalCertificateRequestEvent[] | undefined,
  action: string,
): InstitutionalCertificateRequestEvent | undefined {
  return [...(events ?? [])].reverse().find((event) => event.action === action);
}

export function applicantNameOf(request: Pick<InstitutionalCertificateRequest, "applicant" | "applicant_name">): string {
  return request.applicant?.name || request.applicant_name;
}

/** Club · Field line under a person's name. */
export function placeOf(request: Pick<InstitutionalCertificateRequest, "club" | "local_field">): string {
  return [request.club?.name, request.local_field?.name].filter(Boolean).join(" · ");
}

export type NextPendingSummary = Pick<
  InstitutionalCertificateRequest,
  "request_id" | "submitted_at" | "class_name"
> & { name: string };

export function toNextSummary(request: InstitutionalCertificateRequest): NextPendingSummary {
  return {
    request_id: request.request_id,
    submitted_at: request.submitted_at,
    class_name: request.class_name,
    name: applicantNameOf(request),
  };
}

export type { InstitutionalCertificateRequestDetail };

export type InstitutionalListTab = "pending" | "approved" | "rejected" | "all";

export const INSTITUTIONAL_LIST_TABS: readonly InstitutionalListTab[] = ["pending", "approved", "rejected", "all"];
