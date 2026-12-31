import { getAdminUserDisplayName, isDeletedAccountUser } from "@/lib/admin-users/display";
import { listAdminUsers } from "@/lib/api/admin-users";
import { listClubs } from "@/lib/api/clubs";
import {
  getClubDistrictName,
  getClubListId,
  getClubLocalFieldName,
  type ClubListItem,
} from "@/lib/clubs/fetch-list";

/** Results per group; the rest is one click away in the full list. */
export const RECORD_SEARCH_LIMIT = 5;
export const RECORD_SEARCH_MIN_LENGTH = 2;
/** The club list caps `search` at 100 characters. */
const MAX_TERM_LENGTH = 100;

export type RecordHit = {
  id: string;
  label: string;
  /** Tells apart records with the same name. */
  detail: string | null;
  inactive: boolean;
  url: string;
};

export type RecordHits = { hits: RecordHit[]; total: number };

export function normalizeRecordTerm(query: string): string {
  return query.trim().replace(/\s+/g, " ").slice(0, MAX_TERM_LENGTH);
}

/** A district can carry the name of its local field: said once. */
function joinDetail(parts: Array<string | null | undefined>): string | null {
  return [...new Set(parts.filter(Boolean))].join(" · ") || null;
}

/** Active clubs the viewer manages; the API applies the territory. */
export async function searchClubRecords(term: string): Promise<RecordHits> {
  const payload = (await listClubs({
    search: term,
    active: true,
    page: 1,
    limit: RECORD_SEARCH_LIMIT,
  })) as { data?: ClubListItem[]; meta?: { total?: number } } | null;
  const clubs = Array.isArray(payload?.data) ? payload.data : [];
  const hits = clubs.flatMap((club) => {
    const id = getClubListId(club);
    if (id === null || !club.name) return [];
    return [
      {
        id: `club-${id}`,
        label: club.name,
        detail: joinDetail([getClubDistrictName(club), getClubLocalFieldName(club)]),
        inactive: false,
        url: `/dashboard/clubs/${id}`,
      },
    ];
  });
  return { hits, total: payload?.meta?.total ?? hits.length };
}

/** People the viewer manages; the API applies the territory. */
export async function searchPeopleRecords(term: string): Promise<RecordHits> {
  const result = await listAdminUsers({ search: term, page: 1, limit: RECORD_SEARCH_LIMIT });
  // listAdminUsers reports failures in the result instead of throwing.
  if (!result.endpointAvailable) throw new Error("people-search-unavailable");
  const hits = result.items
    .filter((user) => !isDeletedAccountUser(user))
    .map((user) => ({
      id: `person-${user.user_id}`,
      label: getAdminUserDisplayName(user, { deletedAccount: "" }),
      detail: joinDetail([
        user.club_assignments?.find((assignment) => assignment.club_name)?.club_name,
        user.local_field?.name,
      ]),
      inactive: user.active === false,
      url: `/dashboard/users/${user.user_id}`,
    }));
  return { hits, total: result.meta?.total ?? hits.length };
}
