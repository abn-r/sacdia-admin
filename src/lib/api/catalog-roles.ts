import { apiRequest } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";

export type CatalogRole = {
  role_id: string;
  name: string;
  role_category?: string;
};

export async function listCatalogRoles(category?: "CLUB" | "GLOBAL") {
  const params = category ? { category } : undefined;
  const payload = await apiRequest<unknown>("/catalogs/roles", { params });
  return unwrapApiData<CatalogRole[]>(payload);
}

export type CurrentEcclesiasticalYear = {
  year_id: number;
  start_date?: string;
  end_date?: string;
};

/**
 * The catalog answers `{ ecclesiastical_year_id, name, start_date, end_date }`;
 * callers read `year_id`. Null when the API answers with no year.
 */
export function normalizeCurrentEcclesiasticalYear(raw: unknown): CurrentEcclesiasticalYear | null {
  if (!raw || typeof raw !== "object") return null;
  const year = raw as {
    year_id?: unknown;
    ecclesiastical_year_id?: unknown;
    start_date?: string;
    end_date?: string;
  };
  const id = Number(year.ecclesiastical_year_id ?? year.year_id);
  if (!Number.isFinite(id) || id <= 0) return null;
  return { year_id: id, start_date: year.start_date, end_date: year.end_date };
}

export async function getCurrentEcclesiasticalYear(): Promise<CurrentEcclesiasticalYear | null> {
  const payload = await apiRequest<unknown>("/catalogs/ecclesiastical-years/current");
  return normalizeCurrentEcclesiasticalYear(unwrapApiData<unknown>(payload));
}
