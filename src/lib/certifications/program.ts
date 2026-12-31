import type { RequirementStats } from "@/lib/certifications/enrollments";

/**
 * The program of a certification: only its PUBLISHED version (D5), as
 * `GET /certifications/certifications/:id` returns it (B3).
 */

type AnyRecord = Record<string, unknown>;

export type CertificationVersionSummary = {
  version_id: number;
  version_number: number;
  min_duration_months: number | null;
  max_duration_months: number | null;
  published_at: string | null;
};

export type ProgramRequirement = {
  section_id: number;
  name: string;
  description: string | null;
  required: boolean;
  sort_order: number;
};

export type ProgramModule = {
  module_id: number;
  name: string;
  description: string | null;
  sort_order: number;
  requirements: ProgramRequirement[];
};

export type CertificationProgram = {
  certification_id: number;
  name: string;
  description: string | null;
  active: boolean;
  version: CertificationVersionSummary | null;
  requirements_count: number;
  modules: ProgramModule[];
};

function record(value: unknown): AnyRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as AnyRecord) : {};
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function positive(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : null;
}

function order(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function normalizeCertificationVersion(value: unknown): CertificationVersionSummary | null {
  const raw = record(value);
  const id = positive(raw.version_id);
  const number = positive(raw.version_number);
  if (!id || !number) return null;
  return {
    version_id: id,
    version_number: number,
    min_duration_months: positive(raw.min_duration_months),
    max_duration_months: positive(raw.max_duration_months),
    published_at: text(raw.published_at),
  };
}

/** `{ data: {...} }`, `{ data: { data: {...} } }` or the bare object; null when it is not a certification. */
function certificationRoot(payload: unknown): AnyRecord | null {
  const root = record(payload);
  const nested = record(root.data);
  if (nested.certification_id != null || nested.name != null) return nested;
  const deeper = record(nested.data);
  if (deeper.certification_id != null || deeper.name != null) return deeper;
  if (root.certification_id != null || root.name != null) return root;
  return null;
}

export function normalizeCertificationProgram(payload: unknown): CertificationProgram | null {
  const cert = certificationRoot(payload);
  if (!cert) return null;
  const rawModules = Array.isArray(cert.modules) ? cert.modules.map(record) : [];
  const modules = rawModules
    .map((mod, index): ProgramModule => {
      const rawSections = Array.isArray(mod.sections) ? mod.sections.map(record) : [];
      return {
        module_id: positive(mod.module_id) ?? 0,
        name: text(mod.name) ?? text(mod.title) ?? "",
        description: text(mod.description),
        sort_order: order(mod.sort_order, index),
        requirements: rawSections
          .map((sec, j): ProgramRequirement => ({
            section_id: positive(sec.section_id) ?? 0,
            name: text(sec.name) ?? text(sec.title) ?? "",
            description: text(sec.description),
            required: sec.required !== false,
            sort_order: order(sec.sort_order, j),
          }))
          .sort((a, b) => a.sort_order - b.sort_order),
      };
    })
    .sort((a, b) => a.sort_order - b.sort_order);
  const counted = modules.reduce((acc, mod) => acc + mod.requirements.length, 0);
  return {
    certification_id: positive(cert.certification_id) ?? 0,
    name: text(cert.name) ?? "",
    description: text(cert.description),
    active: cert.active !== false,
    version: normalizeCertificationVersion(cert.version),
    requirements_count: positive(cert.requirements_count) ?? counted,
    modules,
  };
}

export function allRequirements(program: Pick<CertificationProgram, "modules">): ProgramRequirement[] {
  return program.modules.flatMap((mod) => mod.requirements);
}

// ─── Module board (A5) ───────────────────────────────────────────────────────

export type ModuleBoardRow = {
  module: ProgramModule;
  /** Required requirements of the module. */
  required: number;
  /**
   * People with every required requirement of the module approved (B2
   * `modules[].complete`); null when the backend does not report it.
   */
  complete: number | null;
  /** Active people in scope: the length of the bar. */
  enrollments: number;
  /** Sent requirements waiting review, added over the module's required requirements. */
  submitted: number;
  /** Requirements with changes asked, added over the module's required requirements. */
  changes: number;
  /** The requirement with most changes asked (ties: most sent), or null when nobody has changes. */
  stuck: { requirement: ProgramRequirement; changes: number } | null;
};

/**
 * One row per module (V3 board): «Lo tienen completo: X de N» from B2
 * `modules`, plus sent / with changes and where people get stuck from the
 * per-requirement stats. A module B2 does not list counts as 0 complete only
 * when B2 sent `modules` at all; without it the count is unknown.
 */
export function moduleBoard(program: Pick<CertificationProgram, "modules">, stats: RequirementStats): ModuleBoardRow[] {
  const bySection = new Map(stats.sections.map((section) => [section.section_id, section]));
  const completeByModule = stats.modules ? new Map(stats.modules.map((m) => [m.module_id, m.complete])) : null;
  return program.modules.map((mod) => {
    const required = mod.requirements.filter((req) => req.required);
    let submitted = 0;
    let changes = 0;
    let stuck: ModuleBoardRow["stuck"] = null;
    let stuckSubmitted = 0;
    for (const req of required) {
      const s = bySection.get(req.section_id);
      if (!s) continue;
      submitted += s.submitted;
      changes += s.changes_requested;
      if (
        s.changes_requested > 0 &&
        (!stuck ||
          s.changes_requested > stuck.changes ||
          (s.changes_requested === stuck.changes && s.submitted > stuckSubmitted))
      ) {
        stuck = { requirement: req, changes: s.changes_requested };
        stuckSubmitted = s.submitted;
      }
    }
    return {
      module: mod,
      required: required.length,
      complete: completeByModule ? Math.min(completeByModule.get(mod.module_id) ?? 0, stats.enrollments) : null,
      enrollments: stats.enrollments,
      submitted,
      changes,
      stuck,
    };
  });
}

/** Approved people of one requirement, from B2. */
export function requirementStats(stats: RequirementStats, sectionId: number) {
  return stats.sections.find((section) => section.section_id === sectionId) ?? null;
}
