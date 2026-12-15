import { toRequirementStatus, type RequirementStatus } from "@/lib/certifications/enrollments";

/**
 * Read-only progress of one person in one certification (D2): the state of
 * every requirement of the enrollment's version, as the review left it.
 * `GET /certifications/users/:userId/certifications/:id/progress`.
 */

type AnyRecord = Record<string, unknown>;

export type ProgressRequirement = {
  section_id: number;
  name: string | null;
  status: RequirementStatus;
  required: boolean;
  submitted_at: string | null;
  reviewed_at: string | null;
  last_review_comment: string | null;
};

export type ProgressModule = {
  module_id: number;
  name: string | null;
  requirements: ProgressRequirement[];
};

export type ProgressData = {
  user_id: string;
  certification_id: number;
  status: string | null;
  enrolled_at: string | null;
  modules: ProgressModule[];
};

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function num(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function statusOf(section: AnyRecord): RequirementStatus {
  if (typeof section.status === "string") return toRequirementStatus(section.status);
  // Legacy payloads only carried `completed`.
  return section.completed === true ? "APPROVED" : "NOT_STARTED";
}

export function normalizeProgress(raw: unknown, userId: string, certificationId: number): ProgressData {
  const root = (raw && typeof raw === "object" ? raw : {}) as AnyRecord;
  const data = (root.data && typeof root.data === "object" ? root.data : root) as AnyRecord;
  const rawModules = Array.isArray(data.modules) ? data.modules : [];

  return {
    user_id: userId,
    certification_id: certificationId,
    status: text(data.status),
    enrolled_at: text(data.enrollment_date) ?? text(data.enrolled_at),
    modules: rawModules.map((mod): ProgressModule => {
      const m = (mod && typeof mod === "object" ? mod : {}) as AnyRecord;
      const rawSections = Array.isArray(m.sections) ? m.sections : [];
      return {
        module_id: num(m.module_id) ?? 0,
        name: text(m.name) ?? text(m.title),
        requirements: rawSections.map((sec): ProgressRequirement => {
          const s = (sec && typeof sec === "object" ? sec : {}) as AnyRecord;
          return {
            section_id: num(s.section_id) ?? 0,
            name: text(s.name) ?? text(s.title),
            status: statusOf(s),
            required: s.required !== false,
            submitted_at: text(s.submitted_at),
            reviewed_at: text(s.reviewed_at),
            last_review_comment: text(s.last_review_comment),
          };
        }),
      };
    }),
  };
}

/** «Por atender»: what was sent (waits on the review) or came back with changes, in program order. */
export function attentionRequirements(data: Pick<ProgressData, "modules">): ProgressRequirement[] {
  return data.modules.flatMap((mod) =>
    mod.requirements.filter((req) => req.status === "SUBMITTED" || req.status === "CHANGES_REQUESTED"),
  );
}
