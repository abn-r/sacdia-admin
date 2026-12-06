import { isForbiddenActionError } from "@/lib/api/action-error";
import { ApiError, apiRequest } from "@/lib/api/client";
import { getClubLeadership } from "@/lib/api/club-detail";
import {
  getCurrentEcclesiasticalYear,
  listCatalogRoles,
} from "@/lib/api/catalog-roles";
import { listClubTypes, listEcclesiasticalYears } from "@/lib/api/catalogs";
import { unwrapApiData } from "@/lib/api/unwrap";
import {
  listNormalizedClubSectionMembers,
  getClubSectionDirectorDesignation,
  type ClubDirectorDesignation,
} from "@/lib/api/clubs";
import {
  getClubSections,
  isClubSectionActive,
  resolveClubId,
  resolveClubTypeSlots,
  type ClubDetailPayload,
  type ClubFull,
  type ClubTypeOption,
  type SectionMembersGroup,
} from "@/lib/clubs/types";

function toClubTypeOptions(payload: unknown): ClubTypeOption[] {
  const items = unwrapApiData<unknown>(payload);
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { club_type_id?: unknown; name?: unknown };
    const id = Number(row.club_type_id);
    const name = typeof row.name === "string" ? row.name.trim() : "";
    if (!Number.isInteger(id) || id <= 0 || !name) return [];
    return [{ club_type_id: id, name }];
  });
}

function unwrapClub(payload: unknown): ClubFull {
  const wrapped = payload as { data?: ClubFull } | ClubFull;
  if (
    wrapped &&
    typeof wrapped === "object" &&
    "data" in wrapped &&
    wrapped.data &&
    typeof wrapped.data === "object"
  ) {
    return wrapped.data;
  }
  return wrapped as ClubFull;
}

/**
 * Policy: a club the actor may not see (403, out of territory / club scope)
 * is reported like a missing one (`null` → `notFound()`), so the URL does not
 * reveal whether the club exists. The forbidden case is classified through
 * `classifyActionError` like every other 403.
 */
export async function fetchClubById(clubId: number): Promise<ClubFull | null> {
  try {
    const payload = await apiRequest<unknown>(`/clubs/${clubId}`);
    return unwrapClub(payload);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    if (isForbiddenActionError(error)) {
      return null;
    }
    throw error;
  }
}

async function loadSectionMembers(
  clubId: number,
  sections: ClubFull["club_sections"],
): Promise<SectionMembersGroup[]> {
  if (!sections?.length) return [];

  const groups = await Promise.all(
    sections.map(async (section): Promise<SectionMembersGroup | null> => {
      const sectionId = section.club_section_id;
      if (!sectionId) return null;

      const members = await listNormalizedClubSectionMembers(clubId, sectionId, {
        active: true,
      }).catch(() => []);

      const clubTypeName =
        section.club_type?.name ?? section.club_types?.name ?? "—";

      return {
        sectionId,
        sectionName: clubTypeName,
        clubTypeId: section.club_type_id ?? section.club_types?.club_type_id ?? 0,
        clubTypeName,
        clubTypeSlug: section.club_type?.slug ?? null,
        fee: section.fee ?? null,
        soulsTarget: section.souls_target ?? null,
        active: isClubSectionActive(section),
        members,
      } satisfies SectionMembersGroup;
    }),
  );

  return groups.filter((group): group is SectionMembersGroup => group != null);
}

/** Find the next ecclesiastical year: first year whose start_date > currentEndDate. */
function resolveNextYearId(
  allYears: Awaited<ReturnType<typeof listEcclesiasticalYears>>,
  currentEndDate: string | undefined,
): number | null {
  if (!currentEndDate) return null;
  const future = allYears
    .filter((y) => y.start_date > currentEndDate)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
  return future[0]?.ecclesiastical_year_id ?? null;
}

export async function loadClubDetail(
  clubIdParam: string | number,
  options: {
    canManageRoles?: boolean;
    canCreateSections?: boolean;
    canDesignateNextDirector?: boolean;
    canSucceedDirector?: boolean;
    canEnrollAnnualContinuations?: boolean;
    canToggleSections?: boolean;
    canViewProfiles?: boolean;
  } = {},
): Promise<ClubDetailPayload | null> {
  const club = await fetchClubById(Number(clubIdParam));
  if (!club) return null;

  const clubId = resolveClubId(club, clubIdParam);
  const sections = getClubSections(club);
  const sectionsLimited = club.sections_scope === "covered";

  const [clubTypes, leadership, clubRoles, currentYear, sectionMemberGroups, allYears] =
    await Promise.all([
      // A coordinator sees only their sections: the slots come from those,
      // so the other types do not read as "not enabled".
      sectionsLimited ? Promise.resolve([]) : listClubTypes().catch(() => []),
      getClubLeadership(clubId).catch(() => ({
        director: null,
        deputies: [],
        secretaries: [],
        others: [],
      })),
      listCatalogRoles("CLUB").catch(() => []),
      getCurrentEcclesiasticalYear().catch(() => null),
      loadSectionMembers(clubId, sections),
      listEcclesiasticalYears().catch(() => [] as Awaited<ReturnType<typeof listEcclesiasticalYears>>),
    ]);

  const nextYearId = resolveNextYearId(allYears, currentYear?.end_date);

  // Fetch designations for each section when the actor can designate and a next year exists.
  const canDesignate = options.canDesignateNextDirector ?? false;
  let designationsBySectionId: Record<number, ClubDirectorDesignation> = {};
  if (canDesignate && nextYearId != null) {
    const sectionIds = sections
      .map((s) => s.club_section_id)
      .filter((id): id is number => id != null);

    const entries = await Promise.all(
      sectionIds.map(async (sectionId) => {
        const designation = await getClubSectionDirectorDesignation(
          clubId,
          sectionId,
          nextYearId,
        ).catch(() => null);
        return [sectionId, designation] as [number, ClubDirectorDesignation];
      }),
    );
    designationsBySectionId = Object.fromEntries(entries);
  }

  return {
    club,
    clubId,
    clubTypes: resolveClubTypeSlots(toClubTypeOptions(clubTypes), sections),
    sections,
    sectionMemberGroups,
    leadership,
    clubRoles: clubRoles.map((role) => ({
      role_id: role.role_id,
      name: role.name,
      role_category: role.role_category,
    })),
    currentYearId: currentYear?.year_id ?? null,
    canManageRoles: options.canManageRoles ?? false,
    canCreateSections: options.canCreateSections ?? false,
    canDesignateNextDirector: canDesignate,
    canSucceedDirector: options.canSucceedDirector ?? false,
    canEnrollAnnualContinuations: options.canEnrollAnnualContinuations ?? false,
    canToggleSections: options.canToggleSections ?? false,
    canViewProfiles: options.canViewProfiles ?? false,
    nextYearId,
    designationsBySectionId,
    sectionsLimited,
  };
}
