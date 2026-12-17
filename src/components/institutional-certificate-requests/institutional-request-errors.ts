import { ApiError } from "@/lib/api/client";
import { getApiErrorCode } from "@/lib/api/action-error";

/**
 * What the reviewer can do next after a decision failed:
 * - reload: the request changed under them; reload to see it as it is now
 * - reject: the applicant's data cannot pass; offer the rejection with the reason written
 * - profile: the fix is in the member's profile
 * - none: the phrase says what to do and the dialog stays as it is
 */
export type DecisionErrorOutcome = "reload" | "reject" | "profile" | "none";

export type DecisionErrorKey =
  | "BIRTHDAY_REQUIRED"
  | "DATE_REQUIRED"
  | "CLASS_MINIMUM_AGE_REQUIRED"
  | "AGE_BELOW_MINIMUM"
  | "YEAR_NOT_FOUND"
  | "YEAR_AMBIGUOUS"
  | "AUTHORIZATION_PENDING"
  | "REVISION_CONFLICT"
  | "DECISION_IMMUTABLE"
  | "INSTITUTIONAL_SELF_REVIEW"
  | "INSTITUTIONAL_FORBIDDEN"
  | "FILE_NOT_CONFIRMED"
  | "STATUS_INVALID"
  | "REQUEST_NOT_FOUND"
  | "REJECTION_REASON_REQUIRED"
  | "CATALOG_NOT_FOUND";

/** Backend code (`CERTIFICATE_IMPORT_*`) to the key of its phrase and its way out. */
export const DECISION_ERRORS: Record<string, { key: DecisionErrorKey; outcome: DecisionErrorOutcome }> = {
  CERTIFICATE_IMPORT_BIRTHDAY_REQUIRED: { key: "BIRTHDAY_REQUIRED", outcome: "profile" },
  CERTIFICATE_IMPORT_DATE_REQUIRED: { key: "DATE_REQUIRED", outcome: "reject" },
  CERTIFICATE_IMPORT_CLASS_MINIMUM_AGE_REQUIRED: { key: "CLASS_MINIMUM_AGE_REQUIRED", outcome: "none" },
  CERTIFICATE_IMPORT_AGE_BELOW_MINIMUM: { key: "AGE_BELOW_MINIMUM", outcome: "reject" },
  CERTIFICATE_IMPORT_YEAR_NOT_FOUND: { key: "YEAR_NOT_FOUND", outcome: "none" },
  CERTIFICATE_IMPORT_YEAR_AMBIGUOUS: { key: "YEAR_AMBIGUOUS", outcome: "none" },
  CERTIFICATE_IMPORT_AUTHORIZATION_PENDING: { key: "AUTHORIZATION_PENDING", outcome: "none" },
  CERTIFICATE_IMPORT_REVISION_CONFLICT: { key: "REVISION_CONFLICT", outcome: "reload" },
  CERTIFICATE_IMPORT_DECISION_IMMUTABLE: { key: "DECISION_IMMUTABLE", outcome: "reload" },
  CERTIFICATE_IMPORT_INSTITUTIONAL_SELF_REVIEW: { key: "INSTITUTIONAL_SELF_REVIEW", outcome: "none" },
  CERTIFICATE_IMPORT_INSTITUTIONAL_FORBIDDEN: { key: "INSTITUTIONAL_FORBIDDEN", outcome: "none" },
  CERTIFICATE_IMPORT_FILE_NOT_CONFIRMED: { key: "FILE_NOT_CONFIRMED", outcome: "none" },
  CERTIFICATE_IMPORT_STATUS_INVALID: { key: "STATUS_INVALID", outcome: "reload" },
  CERTIFICATE_IMPORT_REQUEST_NOT_FOUND: { key: "REQUEST_NOT_FOUND", outcome: "reload" },
  CERTIFICATE_IMPORT_REJECTION_REASON_REQUIRED: { key: "REJECTION_REASON_REQUIRED", outcome: "none" },
  CERTIFICATE_IMPORT_CATALOG_NOT_FOUND: { key: "CATALOG_NOT_FOUND", outcome: "none" },
};

/** Codes whose way out is "reject with this reason": the key of the reason text per code. */
export const REJECT_REASON_KEYS: Partial<Record<DecisionErrorKey, "DATE_REQUIRED" | "AGE_BELOW_MINIMUM">> = {
  DATE_REQUIRED: "DATE_REQUIRED",
  AGE_BELOW_MINIMUM: "AGE_BELOW_MINIMUM",
};

export type ResolvedDecisionError =
  | { known: true; key: DecisionErrorKey; outcome: DecisionErrorOutcome; age?: number; minimumAge?: number }
  | { known: false };

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/**
 * The code of a failed decision, from either body shape the backend uses:
 * `{ code }` (domain exceptions) or a plain exception whose `message` is the code.
 */
export function decisionErrorCode(error: unknown): string | undefined {
  const code = getApiErrorCode(error);
  if (code) return code;
  if (!(error instanceof ApiError)) return undefined;
  const payload = error.payload as { message?: unknown; details?: { message?: unknown } } | null;
  const candidates = [payload?.message, payload?.details?.message, error.message];
  for (const candidate of candidates) {
    const text = Array.isArray(candidate) ? candidate[0] : candidate;
    if (typeof text === "string" && text in DECISION_ERRORS) return text;
  }
  return undefined;
}

/** `age` and `minimumAge` of the age error, wherever the body carries them. */
function ageDetails(error: unknown): { age?: number; minimumAge?: number } {
  if (!(error instanceof ApiError) || !error.payload || typeof error.payload !== "object") return {};
  const root = error.payload as Record<string, unknown>;
  for (const holder of [root.details, root.data, root.namedArgs, root]) {
    if (holder && typeof holder === "object") {
      const { age, minimumAge } = holder as Record<string, unknown>;
      if (asNumber(age) !== undefined && asNumber(minimumAge) !== undefined) {
        return { age: asNumber(age) as number, minimumAge: asNumber(minimumAge) as number };
      }
    }
  }
  return {};
}

/** A known code gets its own phrase; anything else falls back to the backend text in the dialog. */
export function resolveDecisionError(error: unknown): ResolvedDecisionError {
  const code = decisionErrorCode(error);
  const entry = code ? DECISION_ERRORS[code] : undefined;
  if (!entry) return { known: false };
  return { known: true, ...entry, ...(entry.key === "AGE_BELOW_MINIMUM" ? ageDetails(error) : {}) };
}
