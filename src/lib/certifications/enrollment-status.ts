/** `certification_enrollment_status_enum`, in the order of the enrollment's life. */
export const ENROLLMENT_STATUSES = [
  "ENROLLED",
  "IN_PROGRESS",
  "READY_FOR_CLOSEOUT",
  "SUBMITTED_FOR_FINAL_REVIEW",
  "APPROVED",
  "CERTIFIED",
  "WITHDRAWN",
  "EXPIRED",
  "CHANGES_REQUESTED",
] as const;

export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export function isEnrollmentStatus(value: string): value is EnrollmentStatus {
  return (ENROLLMENT_STATUSES as readonly string[]).includes(value);
}

/** Tone of the tinted chip of each state (mockup `E.STATUS`). */
export type ChipTone = "muted" | "info" | "warning" | "success" | "error";

export const ENROLLMENT_STATUS_TONE: Record<EnrollmentStatus, ChipTone> = {
  ENROLLED: "muted",
  IN_PROGRESS: "muted",
  READY_FOR_CLOSEOUT: "info",
  SUBMITTED_FOR_FINAL_REVIEW: "info",
  CHANGES_REQUESTED: "warning",
  APPROVED: "success",
  CERTIFIED: "success",
  WITHDRAWN: "muted",
  EXPIRED: "error",
};
