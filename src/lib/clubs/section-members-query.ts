import type { QueryClient } from "@tanstack/react-query";

import { listNormalizedClubSectionMembers, type ClubSectionMember } from "@/lib/api/clubs";

const SECTION_MEMBERS_STALE_MS = 5 * 60 * 1000;

export type SectionMembersLoader = (clubId: number, sectionId: number) => Promise<ClubSectionMember[]>;

/**
 * Members of a section, read once and shared by the tabs that only show a role,
 * a class or a photo next to a name.
 */
export function sharedSectionMembersLoader(queryClient: QueryClient): SectionMembersLoader {
  return (clubId, sectionId) =>
    queryClient.fetchQuery({
      queryKey: ["club-section-members", clubId, sectionId],
      queryFn: () => listNormalizedClubSectionMembers(clubId, sectionId),
      staleTime: SECTION_MEMBERS_STALE_MS,
    });
}
