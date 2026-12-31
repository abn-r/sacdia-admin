import type { CamporeePhase } from "@/lib/api/camporees";

export const CAMPOREE_PHASES: readonly CamporeePhase[] = [
  "preparation",
  "registration_open",
  "registration_closed",
  "in_progress",
  "finished",
];

export function isCamporeePhase(value: unknown): value is CamporeePhase {
  return typeof value === "string" && (CAMPOREE_PHASES as readonly string[]).includes(value);
}

export function phaseIndex(phase: CamporeePhase): number {
  return CAMPOREE_PHASES.indexOf(phase);
}

export type PhaseInput = {
  start_date: string;
  end_date: string;
  club_registration_closed_at?: string | null;
  club_registration_deadline?: string | null;
  /** When clubs can start enrolling. The API does not publish it yet; absent = already open. */
  club_registration_opens_at?: string | null;
  phase?: CamporeePhase | null;
};

function dayOf(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const day = value.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

/**
 * Fallback phase from dates. The backend is the source of truth: it returns
 * `phase` on local and union camporees; use this ONLY when that field is
 * missing (older API). `today` is `YYYY-MM-DD` in the display zone.
 */
export function derivePhase(input: PhaseInput, today: string): CamporeePhase {
  const start = dayOf(input.start_date);
  const end = dayOf(input.end_date);
  if (end && end < today) return "finished";
  if (start && start <= today) return "in_progress";
  const deadline = dayOf(input.club_registration_deadline);
  if (
    (typeof input.club_registration_closed_at === "string" &&
      input.club_registration_closed_at.trim() !== "") ||
    (deadline && deadline < today)
  ) {
    return "registration_closed";
  }
  const opens = dayOf(input.club_registration_opens_at);
  if (opens && opens > today) return "preparation";
  return "registration_open";
}

/** The API phase when present, otherwise the date-derived fallback. */
export function resolveCamporeePhase(input: PhaseInput, today: string): CamporeePhase {
  return isCamporeePhase(input.phase) ? input.phase : derivePhase(input, today);
}
