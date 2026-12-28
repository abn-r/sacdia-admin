import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const listMembers = vi.fn();
vi.mock("@/lib/api/clubs", () => ({
  listNormalizedClubSectionMembers: (...args: unknown[]) => listMembers(...args),
}));

import type { CamporeeClub } from "@/lib/api/camporees";
import { enrichCamporeeClubsWithRegistrarProfiles } from "@/lib/camporees/club-display";

import { sharedSectionMembersLoader } from "./section-members-query";

const club = (sectionId: number, registeredBy: string | null) =>
  ({
    camporee_club_id: sectionId,
    camporee_id: 1,
    club_id: 7,
    club_section_id: sectionId,
    registered_by: registeredBy,
  }) as CamporeeClub;

describe("sharedSectionMembersLoader", () => {
  beforeEach(() => {
    listMembers.mockReset();
    listMembers.mockResolvedValue([{ user_id: "u-1", role_display_name: "Director", picture_url: null }]);
  });

  it("reads each section once however many times a tab is opened", async () => {
    const load = sharedSectionMembersLoader(new QueryClient());
    const clubs = [club(11, "u-1"), club(12, "u-1")];

    const first = await enrichCamporeeClubsWithRegistrarProfiles(clubs, load);
    const second = await enrichCamporeeClubsWithRegistrarProfiles(clubs, load);

    expect(first.map((row) => row.registered_by_role)).toEqual(["Director", "Director"]);
    expect(second).toEqual(first);
    expect(listMembers.mock.calls).toEqual([
      [7, 11],
      [7, 12],
    ]);
  });

  it("skips a club without a registrar and asks again after a failure", async () => {
    const load = sharedSectionMembersLoader(new QueryClient({ defaultOptions: { queries: { retry: false } } }));
    await enrichCamporeeClubsWithRegistrarProfiles([club(11, null)], load);
    expect(listMembers).not.toHaveBeenCalled();

    listMembers.mockRejectedValueOnce(new Error("503"));
    const failed = await enrichCamporeeClubsWithRegistrarProfiles([club(11, "u-1")], load);
    expect(failed[0].registered_by_role).toBeUndefined();
    const retried = await enrichCamporeeClubsWithRegistrarProfiles([club(11, "u-1")], load);
    expect(retried[0].registered_by_role).toBe("Director");
  });
});
