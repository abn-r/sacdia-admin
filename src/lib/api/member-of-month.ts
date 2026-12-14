import { apiRequest } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";
import type { ChildLevel, ClubTypeRef, DeliveryScope, NamedRef } from "@/lib/api/reports-delivery";

/**
 * `pending`: the month is not evaluated yet. `not_evaluated`: its evaluation
 * time passed and nothing ran for the section (only after evaluations started
 * being recorded).
 */
export type MomKind = "winner" | "tie" | "none" | "pending" | "not_evaluated";

export type MomCounts = {
  sections: number;
  evaluated: number;
  winner: number;
  tie: number;
  none: number;
  /** Sections with a winner and at least one winner who did not get the notice. */
  unnotified: number;
  pending: number;
  not_evaluated: number;
};

export type MomPeriod = {
  year: number;
  month: number;
  evaluated: boolean;
  evaluates_at: string;
  evaluated_at: string | null;
  at_year_close: boolean;
};

export type MomCoverageChild = {
  level: ChildLevel;
  id: number;
  name: string;
  club_count: number;
  section_count: number;
  counts: MomCounts;
};

export type MomCoverage = {
  period: MomPeriod;
  scope: DeliveryScope;
  totals: MomCounts;
  children: MomCoverageChild[];
};

export type MomWinner = {
  user_id: string;
  name: string;
  image: string | null;
  points: number;
  notified: boolean;
};

export type MomEvaluation = {
  evaluated_at: string;
  source: "auto" | "manual" | string;
  evaluated_by_name: string | null;
};

export type MomSectionRow = {
  club_section_id: number;
  club: { club_id: number; name: string } | null;
  club_type: ClubTypeRef | null;
  local_field: NamedRef | null;
  kind: MomKind;
  points: number | null;
  /** null when there is no winner to notify. */
  notified: boolean | null;
  winners: MomWinner[];
  evaluation: MomEvaluation | null;
};

export type MomSectionsPage = { total: number; page: number; limit: number; items: MomSectionRow[] };

export type MomHistoryItem = {
  year: number;
  month: number;
  kind: MomKind;
  points: number | null;
  winners: MomWinner[];
  notified: boolean | null;
  evaluation: MomEvaluation | null;
};

export type MomQuery = { year: number; month: number; scope?: string; club_type_id?: number };
export type MomSectionsQuery = MomQuery & { view?: "all" | "attention"; page?: number; limit?: number };

function compact(query: Record<string, unknown>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    out[key] = typeof value === "number" ? value : String(value);
  }
  return out;
}

/** GET /member-of-month/admin/coverage (server and client). */
export async function getMomCoverage(query: MomQuery): Promise<MomCoverage> {
  const res = await apiRequest<unknown>("/member-of-month/admin/coverage", { params: compact(query) });
  return unwrapApiData<MomCoverage>(res);
}

/** GET /member-of-month/admin/sections (server and client). */
export async function listMomSections(query: MomSectionsQuery): Promise<MomSectionsPage> {
  const res = await apiRequest<unknown>("/member-of-month/admin/sections", { params: compact(query) });
  return unwrapApiData<MomSectionsPage>(res);
}

/** GET /member-of-month/admin/sections/:id/history: latest month first, the current (pending) one included. */
export async function getMomSectionHistory(sectionId: number, limit = 12): Promise<MomHistoryItem[]> {
  const res = await apiRequest<unknown>(`/member-of-month/admin/sections/${sectionId}/history`, {
    params: { limit },
  });
  return unwrapApiData<{ items: MomHistoryItem[] }>(res).items;
}
