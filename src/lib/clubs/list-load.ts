import { apiRequest } from "@/lib/api/client";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import { extractItems, extractMeta } from "@/lib/phase-e-catalogs/fetch-helpers";
import {
  buildClubsListParams,
  parseClubsSignalsMeta,
  type ClubListItem,
  type ClubsListMeta,
  type ClubsListQuery,
  type ClubsSignalsMeta,
} from "@/lib/clubs/fetch-list";

export type ClubsListLoad =
  | {
      ok: true;
      items: ClubListItem[];
      meta: ClubsListMeta;
      /** `null` when the API answered without usable signals: the list must say so. */
      signals: ClubsSignalsMeta | null;
    }
  | { ok: false; error: ErrorStateFromError };

/**
 * Loads one page of `GET /clubs?scope=managed&include=signals`. A failure keeps
 * its kind (403, 429, offline, 5xx) so the list can show the matching
 * `ErrorState`. A failure, or an answer without signals, is never returned as
 * an empty or «ready» list.
 */
export async function loadClubsList(query: ClubsListQuery): Promise<ClubsListLoad> {
  try {
    const params = buildClubsListParams(query);
    const payload = await apiRequest<unknown>(`/clubs?${params.toString()}`);
    const items = extractItems(payload) as ClubListItem[];
    const meta = extractMeta(payload, query.page, query.limit, items.length);
    return { ok: true, items, meta, signals: parseClubsSignalsMeta(payload) };
  } catch (error) {
    return { ok: false, error: errorStateFromError(error) };
  }
}

/**
 * `loadClubsList`, but a 403 caused by a field or district outside the viewer's
 * scope (a shared link) is retried once without those two filters, keeping the
 * search, the tab and the status. `dropped` says the retry happened, so the
 * caller can clean the URL. A 403 with no such filter, or on the retry, stays.
 */
export async function loadClubsListDroppingScopeFilters(
  query: ClubsListQuery,
  load: (query: ClubsListQuery) => Promise<ClubsListLoad> = loadClubsList,
): Promise<{ result: ClubsListLoad; dropped: boolean }> {
  const result = await load(query);
  const hadScopeFilter = Boolean(query.localFieldId || query.districtId);
  if (result.ok || result.error.kind !== "forbidden" || !hadScopeFilter) {
    return { result, dropped: false };
  }
  const retry = await load({ ...query, localFieldId: undefined, districtId: undefined });
  return { result: retry, dropped: true };
}
