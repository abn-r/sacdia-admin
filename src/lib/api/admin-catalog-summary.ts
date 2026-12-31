import { apiRequest } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";

export type AdminCatalogSummaryItem = {
  /** Panel slug of the catalog (`allergies`, `local-fields`, ...). */
  catalog: string;
  active: number;
  inactive: number;
};

export type AdminCatalogSummary = {
  items: AdminCatalogSummaryItem[];
};

/** Active/inactive row counts of every catalog, for the rail. */
export async function getAdminCatalogSummary(): Promise<AdminCatalogSummary> {
  const payload = await apiRequest<unknown>("/admin/catalogs/summary");
  const data = unwrapApiData<Partial<AdminCatalogSummary> | null>(payload);
  return { items: Array.isArray(data?.items) ? data.items : [] };
}
