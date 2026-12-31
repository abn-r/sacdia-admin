/**
 * Single source of truth for the mandatory reason attached to a rejection or
 * "return for changes" decision in every review queue. The backend enforces the
 * same bounds on the trimmed text.
 */
export const REVIEW_REASON_MIN = 5;
export const REVIEW_REASON_MAX = 500;

export type ReviewReasonStatus = "ok" | "too_short" | "too_long";

/** Validates the TRIMMED reason; whitespace-only text is too short. */
export function validateReviewReason(value: string): ReviewReasonStatus {
  const length = value.trim().length;
  if (length < REVIEW_REASON_MIN) return "too_short";
  if (length > REVIEW_REASON_MAX) return "too_long";
  return "ok";
}

export function isValidReviewReason(value: string): boolean {
  return validateReviewReason(value) === "ok";
}
