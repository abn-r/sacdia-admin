import { beforeEach, describe, expect, it, vi } from "vitest";

const mockApiRequest = vi.fn();
vi.mock("@/lib/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...original, apiRequest: (...args: unknown[]) => mockApiRequest(...args) };
});

import { ApiError } from "@/lib/api/client";
import { MANAGED_CLUBS_PATH } from "@/lib/api/clubs";
import {
  coordinatorScopeToSectionOptions,
  loadReviewSectionOptions,
  resolveClubGrantSections,
  searchClubSectionOptions,
  withPendingSections,
} from "@/lib/membership/section-options";
import { deriveCapabilities } from "@/lib/auth/testing/auth-user-fixture";
import type { AuthUser } from "@/lib/auth/types";

const scopeSection = (id: number, club: string | null, type: string | null) => ({
  club_section_id: id,
  name: type,
  club_type_id: 1,
  club_type_name: type,
  club_id: 1,
  club_name: club,
  district_id: null,
  district_name: null,
  local_field_id: null,
  local_field_name: null,
});

const scopePayload = (sections: ReturnType<typeof scopeSection>[]) => ({
  status: "success",
  data: {
    is_coordinator: sections.length > 0,
    club_section_ids: sections.map((s) => s.club_section_id),
    assignments: [],
    sections,
  },
});

const clubGrant = (
  sectionId: number,
  club: string,
  type: string,
  permissions: string[],
  roleName = "director",
) => ({
  assignment_id: `a-${sectionId}`,
  role_name: roleName,
  permissions,
  club: { club_id: 1, club_name: club },
  section: { club_section_id: sectionId, club_type_id: 1, club_type_name: type },
});

const userWith = (
  grants: {
    club_assignments?: unknown[];
    global_roles?: unknown[];
    direct_permissions?: string[];
  },
  // The backend honours only the ACTIVE club assignment; default to the first one.
  activeAssignmentId: string | null = (
    (grants.club_assignments?.[0] as { assignment_id?: string } | undefined)?.assignment_id ?? null
  ),
): AuthUser => {
  const globalRoleNames = (grants.global_roles ?? [])
    .map((role) => (role as { role_name?: unknown }).role_name)
    .filter((name): name is string => typeof name === "string");
  const capabilities = deriveCapabilities({
    globalRoles: globalRoleNames,
    territoryLevel: "open",
    assignableGlobalRoles: [],
  });
  return {
    id: "u1",
    email: "u@test.com",
    authorization: {
      capabilities,
      grants,
      active_assignment: { assignment_id: activeAssignmentId },
    },
  } as unknown as AuthUser;
};

const APPROVE = "club_members:approve";
const VERIFY = "consent:verify";

const clubsPayload = {
  data: [
    {
      club_id: 10,
      name: "Club Halcones",
      club_sections: [
        { club_section_id: 20, club_type_id: 1, active: true, club_types: { name: "Aventureros" } },
        { club_section_id: 21, club_type_id: 2, active: false, club_types: { name: "Guías" } },
      ],
    },
  ],
};

function route(handlers: Record<string, () => unknown>) {
  mockApiRequest.mockImplementation(async (path: string) => {
    const handler = handlers[path];
    if (!handler) throw new Error(`unexpected ${path}`);
    return handler();
  });
}

describe("coordinatorScopeToSectionOptions", () => {
  it("labels each section `club · type` and falls back for missing names", () => {
    expect(
      coordinatorScopeToSectionOptions([
        scopeSection(7, "Club Águilas", "Conquistadores"),
        scopeSection(8, null, null),
      ]),
    ).toEqual([
      { club_section_id: 7, label: "Club Águilas · Conquistadores", mode: "verify-only" },
      { club_section_id: 8, label: "Club · Sección", mode: "verify-only" },
    ]);
  });
});

describe("resolveClubGrantSections", () => {
  it("splits the viewer's own club grants by the permission each carries", () => {
    const grants = resolveClubGrantSections(
      userWith({
        club_assignments: [
          clubGrant(30, "Club Águilas", "Conquistadores", [APPROVE, VERIFY]),
          clubGrant(31, "Club Águilas", "Aventureros", [VERIFY], "secretary"),
          clubGrant(32, "Club Águilas", "Guías", ["other:read"]),
        ],
      }),
    );

    expect(grants.approve).toEqual([
      { club_section_id: 30, label: "Club Águilas · Conquistadores", mode: "approve" },
    ]);
    // Only the active assignment (section 30) counts; 31 and 32 are other assignments.
    expect(grants.verify).toEqual([
      { club_section_id: 30, label: "Club Águilas · Conquistadores", mode: "verify-only" },
    ]);
    expect(grants.approveViaUnscopedList).toBe(false);
  });

  it("only the ACTIVE club assignment counts, like the backend guard", () => {
    const grants = resolveClubGrantSections(
      userWith(
        {
          club_assignments: [
            clubGrant(50, "Club A", "Conquistadores", [APPROVE]),
            clubGrant(51, "Club B", "Aventureros", [APPROVE, VERIFY]),
          ],
        },
        "a-51",
      ),
    );

    expect(grants.approve).toEqual([
      { club_section_id: 51, label: "Club B · Aventureros", mode: "approve" },
    ]);
    expect(grants.verify).toEqual([
      { club_section_id: 51, label: "Club B · Aventureros", mode: "verify-only" },
    ]);
  });

  it("without an active club assignment no club grant opens a section", () => {
    const grants = resolveClubGrantSections(
      userWith({ club_assignments: [clubGrant(52, "Club A", "Guías", [APPROVE])] }, null),
    );

    expect(grants.approve).toEqual([]);
    expect(grants.verify).toEqual([]);
  });

  it("ignores coordinator-role club grants (coordinator authority comes from the scope)", () => {
    const grants = resolveClubGrantSections(
      userWith({
        club_assignments: [clubGrant(40, "Club X", "Guías", [APPROVE, VERIFY], "coordinator")],
      }),
    );

    expect(grants.approve).toEqual([]);
    expect(grants.verify).toEqual([]);
  });

  it("flags a global-role or direct club_members:approve holder (admins keep the /clubs list)", () => {
    expect(
      resolveClubGrantSections(
        userWith({ global_roles: [{ role_name: "admin", permissions: [APPROVE] }] }),
      ).approveViaUnscopedList,
    ).toBe(true);
    expect(
      resolveClubGrantSections(userWith({ direct_permissions: [APPROVE] })).approveViaUnscopedList,
    ).toBe(true);
    expect(
      resolveClubGrantSections(
        userWith({ global_roles: [{ role_name: "coordinator", permissions: [VERIFY] }] }),
      ).approveViaUnscopedList,
    ).toBe(false);
  });

  it("tolerates a user without authorization grants", () => {
    expect(resolveClubGrantSections(null)).toEqual({
      approve: [],
      verify: [],
      approveViaUnscopedList: false,
      coordinatorRoleCanVerify: false,
    });
  });
});

describe("loadReviewSectionOptions", () => {
  beforeEach(() => vi.clearAllMocks());

  const directorGrants = () =>
    resolveClubGrantSections(
      userWith({
        club_assignments: [clubGrant(20, "Club Halcones", "Aventureros", [APPROVE, VERIFY])],
      }),
    );

  it("plain director: own-club grant sections in approve mode, /clubs never called", async () => {
    route({});

    const result = await loadReviewSectionOptions("approve", { clubGrants: directorGrants() });

    expect(result).toEqual({
      available: true,
      coordinatorQueue: false,
      searchable: false,
      sections: [{ club_section_id: 20, label: "Club Halcones · Aventureros", mode: "approve" }],
    });
    expect(mockApiRequest).not.toHaveBeenCalled();
  });

  it("global approver (admin, no club grants): keeps the /clubs list in approve mode", async () => {
    route({ [MANAGED_CLUBS_PATH]: () => clubsPayload });
    const clubGrants = resolveClubGrantSections(
      userWith({ global_roles: [{ role_name: "admin", permissions: [APPROVE] }] }),
    );

    const result = await loadReviewSectionOptions("approve", { clubGrants });

    expect(result).toEqual({
      available: true,
      coordinatorQueue: false,
      searchable: true,
      sections: [{ club_section_id: 20, label: "Club Halcones · Aventureros", mode: "approve" }],
    });
  });

  it("global approver whose /clubs fails is unavailable", async () => {
    route({
      [MANAGED_CLUBS_PATH]: () => {
        throw new ApiError("nope", 500, null);
      },
    });
    const clubGrants = resolveClubGrantSections(userWith({ direct_permissions: [APPROVE] }));

    const result = await loadReviewSectionOptions("approve", { clubGrants });

    expect(result.available).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it("coordinator + director elsewhere: own sections approve, covered sections verify-only", async () => {
    route({
      "/coordination/me/scope": () =>
        scopePayload([
          scopeSection(7, "Club Águilas", "Conquistadores"),
          scopeSection(9, "Club Pumas", "Aventureros"),
        ]),
      [MANAGED_CLUBS_PATH]: () => clubsPayload,
    });

    const result = await loadReviewSectionOptions("approve", {
      clubGrants: directorGrants(),
      includeCoordinatorScope: true,
    });

    expect(result.available).toBe(true);
    expect(result.sections).toEqual([
      { club_section_id: 20, label: "Club Halcones · Aventureros", mode: "approve" },
      { club_section_id: 7, label: "Club Águilas · Conquistadores", mode: "verify-only" },
      { club_section_id: 9, label: "Club Pumas · Aventureros", mode: "verify-only" },
    ]);
    expect(mockApiRequest).not.toHaveBeenCalledWith(MANAGED_CLUBS_PATH);
  });

  it("a section covered by the scope but NOT in the viewer's club grants stays verify-only even if /clubs lists it", async () => {
    route({
      "/coordination/me/scope": () =>
        scopePayload([scopeSection(20, "Club Halcones", "Aventureros")]),
      [MANAGED_CLUBS_PATH]: () => clubsPayload,
    });
    const clubGrants = resolveClubGrantSections(
      userWith({ club_assignments: [clubGrant(50, "Club Otro", "Guías", [APPROVE, VERIFY])] }),
    );

    const result = await loadReviewSectionOptions("approve", {
      clubGrants,
      includeCoordinatorScope: true,
    });

    expect(result.sections).toEqual([
      { club_section_id: 50, label: "Club Otro · Guías", mode: "approve" },
      { club_section_id: 20, label: "Club Halcones · Aventureros", mode: "verify-only" },
    ]);
  });

  it("a section in both the club approve grants and the scope is approve (club role authority)", async () => {
    route({
      "/coordination/me/scope": () =>
        scopePayload([scopeSection(20, "Club Halcones", "Aventureros")]),
    });

    const result = await loadReviewSectionOptions("approve", {
      clubGrants: directorGrants(),
      includeCoordinatorScope: true,
    });

    expect(result.sections).toEqual([
      { club_section_id: 20, label: "Club Halcones · Aventureros", mode: "approve" },
    ]);
  });

  it("approve mode: scope failing still returns the club grant sections", async () => {
    route({
      "/coordination/me/scope": () => {
        throw new ApiError("boom", 500, null);
      },
    });

    const result = await loadReviewSectionOptions("approve", {
      clubGrants: directorGrants(),
      includeCoordinatorScope: true,
    });

    expect(result.available).toBe(true);
    expect(result.sections.map((s) => s.club_section_id)).toEqual([20]);
  });

  it("approve mode: a failing scope with no club sections is unavailable", async () => {
    route({
      "/coordination/me/scope": () => {
        throw new ApiError("boom", 500, null);
      },
    });

    const result = await loadReviewSectionOptions("approve", {
      clubGrants: resolveClubGrantSections(userWith({})),
      includeCoordinatorScope: true,
    });

    expect(result.available).toBe(false);
    expect(result.sections).toEqual([]);
  });

  it("verify-only coordinator: only the scope sections, /clubs is never called", async () => {
    route({
      "/coordination/me/scope": () =>
        scopePayload([
          scopeSection(7, "Club Águilas", "Conquistadores"),
          scopeSection(9, "Club Pumas", "Aventureros"),
        ]),
      [MANAGED_CLUBS_PATH]: () => clubsPayload,
    });

    const result = await loadReviewSectionOptions("verify-only", {
      clubGrants: resolveClubGrantSections(userWith({})),
    });

    expect(result.available).toBe(true);
    expect(result.sections.map((s) => s.club_section_id)).toEqual([7, 9]);
    expect(result.sections.every((s) => s.mode === "verify-only")).toBe(true);
    expect(mockApiRequest).not.toHaveBeenCalledWith(MANAGED_CLUBS_PATH);
  });

  it("verify-only: adds sections where a club role carries consent:verify, scope wins the duplicate", async () => {
    route({
      "/coordination/me/scope": () =>
        scopePayload([scopeSection(31, "Club Águilas", "Aventureros")]),
    });
    const clubGrants = resolveClubGrantSections(
      userWith({
        club_assignments: [
          clubGrant(32, "Club Águilas", "Guías", [VERIFY], "secretary"),
        ],
      }),
    );

    const result = await loadReviewSectionOptions("verify-only", { clubGrants });

    expect(result.sections).toEqual([
      { club_section_id: 32, label: "Club Águilas · Guías", mode: "verify-only" },
      { club_section_id: 31, label: "Club Águilas · Aventureros", mode: "verify-only" },
    ]);
    expect(mockApiRequest).not.toHaveBeenCalledWith(MANAGED_CLUBS_PATH);
  });

  it("verify-only: unavailable with the error when the scope fails and there are no club sections", async () => {
    route({
      "/coordination/me/scope": () => {
        throw new ApiError("boom", 500, null);
      },
    });

    const result = await loadReviewSectionOptions("verify-only", {
      clubGrants: resolveClubGrantSections(userWith({})),
    });

    expect(result.available).toBe(false);
    expect(result.sections).toEqual([]);
    expect(result.error).toBeTruthy();
  });

  it("verify-only: a failing scope still returns the club consent:verify sections", async () => {
    route({
      "/coordination/me/scope": () => {
        throw new ApiError("boom", 500, null);
      },
    });
    const clubGrants = resolveClubGrantSections(
      userWith({ club_assignments: [clubGrant(32, "Club Águilas", "Guías", [VERIFY], "secretary")] }),
    );

    const result = await loadReviewSectionOptions("verify-only", { clubGrants });

    expect(result.available).toBe(true);
    expect(result.sections.map((s) => s.club_section_id)).toEqual([32]);
  });

  it("verify-only: an empty scope is an empty, available list", async () => {
    route({ "/coordination/me/scope": () => scopePayload([]) });

    const result = await loadReviewSectionOptions("verify-only", {
      clubGrants: resolveClubGrantSections(userWith({})),
    });

    expect(result).toMatchObject({ available: true, sections: [] });
  });
});

describe("loadReviewSectionOptions: coordinator queue flag", () => {
  beforeEach(() => vi.clearAllMocks());

  const noGrants = () => resolveClubGrantSections(userWith({}));
  // The backend serves the aggregate queue only when consent:verify comes from a
  // coordinator ROLE (coordinator / zone-coordinator / general-coordinator).
  const coordinatorRoleGrants = (roleName = "coordinator", permissions = [VERIFY]) =>
    resolveClubGrantSections(userWith({ global_roles: [{ role_name: roleName, permissions }] }));
  const directorGrants = () =>
    resolveClubGrantSections(
      userWith({
        club_assignments: [clubGrant(20, "Club Halcones", "Aventureros", [APPROVE, VERIFY])],
      }),
    );

  it("verify-only coordinator with covered sections: the aggregate queue applies", async () => {
    route({
      "/coordination/me/scope": () =>
        scopePayload([scopeSection(7, "Club Águilas", "Conquistadores")]),
    });

    const result = await loadReviewSectionOptions("verify-only", {
      clubGrants: coordinatorRoleGrants(),
    });

    expect(result.coordinatorQueue).toBe(true);
  });

  it.each(["coordinator", "zone-coordinator", "general-coordinator"])(
    "the %s role carrying consent:verify offers the queue",
    async (roleName) => {
      route({
        "/coordination/me/scope": () =>
          scopePayload([scopeSection(7, "Club Águilas", "Conquistadores")]),
      });

      const result = await loadReviewSectionOptions("verify-only", {
        clubGrants: coordinatorRoleGrants(roleName),
      });

      expect(result.coordinatorQueue).toBe(true);
    },
  );

  it("a coordinator role WITHOUT consent:verify does not offer the queue", async () => {
    route({
      "/coordination/me/scope": () =>
        scopePayload([scopeSection(7, "Club Águilas", "Conquistadores")]),
      [MANAGED_CLUBS_PATH]: () => clubsPayload,
    });

    const result = await loadReviewSectionOptions("approve", {
      clubGrants: coordinatorRoleGrants("coordinator", [APPROVE]),
      includeCoordinatorScope: true,
    });

    expect(result.coordinatorQueue).toBe(false);
  });

  it("consent:verify from a club role or a direct grant (no coordinator role) does not offer the queue, the per-section selector still works", async () => {
    route({
      "/coordination/me/scope": () =>
        scopePayload([scopeSection(7, "Club Águilas", "Conquistadores")]),
    });
    const clubRole = resolveClubGrantSections(
      userWith({ club_assignments: [clubGrant(32, "Club Halcones", "Guías", [VERIFY], "secretary")] }),
    );
    const direct = resolveClubGrantSections(userWith({ direct_permissions: [VERIFY] }));

    for (const clubGrants of [clubRole, direct]) {
      const result = await loadReviewSectionOptions("verify-only", { clubGrants });
      expect(result.coordinatorQueue).toBe(false);
      expect(result.available).toBe(true);
      expect(result.sections.map((s) => s.club_section_id)).toContain(7);
    }
  });

  it("a global role outside coordination.hub_view carrying consent:verify does not offer the queue", async () => {
    route({
      "/coordination/me/scope": () =>
        scopePayload([scopeSection(7, "Club Águilas", "Conquistadores")]),
    });

    const result = await loadReviewSectionOptions("verify-only", {
      clubGrants: coordinatorRoleGrants("director-union"),
    });

    expect(result.coordinatorQueue).toBe(false);
  });

  it("approve-mode reviewer who also coordinates: the aggregate queue applies", async () => {
    route({
      "/coordination/me/scope": () =>
        scopePayload([scopeSection(7, "Club Águilas", "Conquistadores")]),
      [MANAGED_CLUBS_PATH]: () => clubsPayload,
    });

    const result = await loadReviewSectionOptions("approve", {
      clubGrants: { ...directorGrants(), coordinatorRoleCanVerify: true },
      includeCoordinatorScope: true,
    });

    expect(result.coordinatorQueue).toBe(true);
  });

  it("approve mode without the coordinator scope never offers the queue", async () => {
    route({});

    const result = await loadReviewSectionOptions("approve", { clubGrants: directorGrants() });

    expect(result.coordinatorQueue).toBe(false);
    expect(mockApiRequest).not.toHaveBeenCalled();
  });

  it("a scope that says is_coordinator=false does not offer the queue", async () => {
    route({
      "/coordination/me/scope": () => ({
        status: "success",
        data: {
          is_coordinator: false,
          club_section_ids: [],
          assignments: [],
          sections: [],
        },
      }),
    });
    const clubGrants = resolveClubGrantSections(
      userWith({ club_assignments: [clubGrant(32, "Club Águilas", "Guías", [VERIFY], "secretary")] }),
    );

    const result = await loadReviewSectionOptions("verify-only", { clubGrants });

    expect(result.coordinatorQueue).toBe(false);
    expect(result.sections.map((s) => s.club_section_id)).toEqual([32]);
  });

  it("a coordinator with no covered sections has nothing to aggregate", async () => {
    route({
      "/coordination/me/scope": () => ({
        status: "success",
        data: { is_coordinator: true, club_section_ids: [], assignments: [], sections: [] },
      }),
    });

    const result = await loadReviewSectionOptions("verify-only", { clubGrants: noGrants() });

    expect(result.coordinatorQueue).toBe(false);
  });

  it("a failing scope never offers the queue", async () => {
    route({
      "/coordination/me/scope": () => {
        throw new ApiError("boom", 500, null);
      },
    });

    const result = await loadReviewSectionOptions("verify-only", { clubGrants: noGrants() });

    expect(result.coordinatorQueue).toBe(false);
  });
});

describe("searchClubSectionOptions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("queries the managed club list with the trimmed term and a page size", async () => {
    mockApiRequest.mockResolvedValueOnce({
      data: [
        {
          name: "Club Halcones",
          club_sections: [
            { club_section_id: 20, club_types: { name: "Aventureros" }, active: true },
            { club_section_id: 21, club_types: { name: "Conquistadores" }, active: false },
          ],
        },
      ],
    });

    const result = await searchClubSectionOptions("  halcones ");

    expect(mockApiRequest).toHaveBeenCalledWith("/clubs", {
      params: { scope: "managed", limit: 20, search: "halcones" },
    });
    expect(result).toEqual([
      { club_section_id: 20, label: "Club Halcones · Aventureros", mode: "approve" },
    ]);
  });

  it("omits search when the term is blank", async () => {
    mockApiRequest.mockResolvedValueOnce([]);
    await searchClubSectionOptions("   ");
    expect(mockApiRequest).toHaveBeenCalledWith("/clubs", {
      params: { scope: "managed", limit: 20 },
    });
  });
});

describe("withPendingSections", () => {
  const options = [
    { club_section_id: 1, label: "Club Orión · Aventureros", mode: "approve" as const },
    { club_section_id: 2, label: "Club Orión · Conquistadores", mode: "approve" as const },
    { club_section_id: 3, label: "Club Vega · Conquistadores", mode: "verify-only" as const },
  ];
  const pending = (club_section_id: number, count: number, extra = {}) => ({
    club_section_id,
    club_name: "Club Sirio",
    club_type_name: "Guías Mayores",
    pending: count,
    mode: "approve" as const,
    ...extra,
  });

  it("marks the pending count and puts the sections that have some first", () => {
    const result = withPendingSections(options, [pending(3, 1), pending(2, 4)]);

    expect(result.map((s) => [s.club_section_id, s.pending])).toEqual([
      [2, 4],
      [3, 1],
      [1, undefined],
    ]);
    // The picker's own mode stands.
    expect(result[1]?.mode).toBe("verify-only");
  });

  it("keeps the order when nothing is pending", () => {
    expect(withPendingSections(options, [])).toEqual(options);
  });

  it("never offers a section the picker did not list unless asked to", () => {
    expect(withPendingSections(options, [pending(99, 2)]).map((s) => s.club_section_id)).toEqual([
      1, 2, 3,
    ]);
  });

  it("adds a missing pending section for a viewer who reaches every club", () => {
    const result = withPendingSections(options, [pending(99, 2, { club_type_name: null })], {
      addMissing: true,
    });

    expect(result[0]).toEqual({
      club_section_id: 99,
      label: "Club Sirio · Sección",
      mode: "approve",
      pending: 2,
    });
  });
});
