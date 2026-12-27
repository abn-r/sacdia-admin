import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  DashboardMetrics,
  OperationsDashboardChild,
  OperationsDashboardScope,
} from "@/lib/api/operations-dashboard";
import { buildAuthUser } from "@/lib/auth/testing/auth-user-fixture";

vi.mock("@/lib/auth/require-page-access", () => ({
  canAccessDashboardPath: vi.fn(),
}));

import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import {
  childGap,
  clubHomeState,
  clubTypeColor,
  firstAccessibleHref,
  groupClassesByClubType,
  homeLayoutKind,
  rankChildrenByGap,
  rankClubs,
  resolveHomeMode,
} from "@/lib/dashboard/operations-home";

const mockCanAccess = vi.mocked(canAccessDashboardPath);

function metrics(
  overrides: {
    reports?: Partial<DashboardMetrics["monthly_reports"]>;
    nonOperational?: number;
    operational?: number;
  } = {},
): DashboardMetrics {
  return {
    administrative_clubs: { total: 2, active: 2, inactive: 0 },
    operations: {
      operational_clubs: overrides.operational ?? 1,
      non_operational_clubs: overrides.nonOperational ?? 0,
      operational_sections: 2,
      operational_rate_pct: 50,
    },
    people: {
      institutionally_active: 10,
      platform_accounts: { active: 10, inactive: 0 },
    },
    classes: { total_enrollments: 4, distinct_people: 4, by_class: [] },
    monthly_reports: {
      expected_sections: 2,
      submitted_sections: 2,
      draft_sections: 0,
      generated_sections: 0,
      missing_sections: 0,
      coverage_pct: 100,
      ...overrides.reports,
    },
    honors: {
      in_progress: 1,
      pending_review: 3,
      approved: 1,
      attribution: "current_affiliation",
    },
    activities: {
      registered: 8,
      joint_registered: 1,
      distinct_participating_sections: 2,
    },
    queues: {
      role_assignments_pending: 0,
      transfers_pending: 0,
      class_validations_pending: 0,
      honors_review_pending: 0,
      annual_folders_pending_union: 0,
    },
  };
}

function child(
  id: number,
  name: string,
  overrides: Parameters<typeof metrics>[0] = {},
): OperationsDashboardChild {
  return { id, name, level: "club", ...metrics(overrides) };
}

const scope = (level: OperationsDashboardScope["level"]): OperationsDashboardScope => ({
  level,
  id: level === "all" || level === "coordinator" ? null : 1,
  name: "Alcance",
  path: [],
});


beforeEach(() => {
  mockCanAccess.mockReset();
});

describe("resolveHomeMode", () => {
  it("dispatches in the actor's own local field or coordinator scope", () => {
    expect(resolveHomeMode(scope("local_field"), {})).toBe("dispatch");
    expect(resolveHomeMode(scope("coordinator"), {})).toBe("dispatch");
  });

  it("supervises at every wider level", () => {
    expect(resolveHomeMode(scope("all"), {})).toBe("supervise");
    expect(resolveHomeMode(scope("division"), {})).toBe("supervise");
    expect(resolveHomeMode(scope("union"), {})).toBe("supervise");
  });

  it("supervises any drilled-down scope, even a local field", () => {
    expect(resolveHomeMode(scope("local_field"), { local_field_id: 7 })).toBe("supervise");
    expect(resolveHomeMode(scope("local_field"), { union_id: 3 })).toBe("supervise");
    expect(resolveHomeMode(scope("union"), { division_id: 1 })).toBe("supervise");
  });

  it("ignores period-only query params", () => {
    expect(
      resolveHomeMode(scope("local_field"), { report_year: 2026, report_month: 8 }),
    ).toBe("dispatch");
  });
});

describe("childGap", () => {
  it("flags report coverage under 85 % only when a reporting month exists", () => {
    const lagging = child(1, "Campo Valle Alto", { reports: { coverage_pct: 84.4, missing_sections: 5 } });
    expect(childGap(lagging, true)).toEqual({
      hasGap: true,
      noClubs: false,
      reasons: [{ kind: "reports", coveragePct: 84.4 }],
    });
    expect(childGap(lagging, false).hasGap).toBe(false);
  });

  it("does not flag a child at the target", () => {
    expect(childGap(child(1, "A", { reports: { coverage_pct: 85, missing_sections: 1 } }), true).hasGap).toBe(false);
  });

  it("flags more than 10 % of clubs not operating", () => {
    expect(childGap(child(1, "A", { operational: 14, nonOperational: 3 }), true).reasons).toEqual([
      { kind: "nonOperational", count: 3 },
    ]);
    expect(childGap(child(1, "A", { operational: 9, nonOperational: 1 }), true).hasGap).toBe(false);
  });
});

describe("children without clubs", () => {
  it("are neither a gap nor up to date, and go last", () => {
    const empty = child(4, "Campo Arenal", { operational: 0, nonOperational: 0, reports: { coverage_pct: null, expected_sections: 0, submitted_sections: 0 } });
    expect(childGap(empty, true)).toEqual({ reasons: [], hasGap: false, noClubs: true });

    const ranked = rankChildrenByGap(
      [empty, child(1, "Campo Los Pinos", { reports: { coverage_pct: 100 } }), child(2, "Campo Valle Alto", { reports: { coverage_pct: 80 } })],
      true,
    );
    expect(ranked.map((row) => row.child.name)).toEqual(["Campo Valle Alto", "Campo Los Pinos", "Campo Arenal"]);
  });
});

describe("rankChildrenByGap", () => {
  it("puts children with more reasons first, then the lowest coverage, then the name", () => {
    const ranked = rankChildrenByGap(
      [
        child(1, "Campo Los Pinos", { reports: { coverage_pct: 100 } }),
        child(2, "Campo Valle Alto", { reports: { coverage_pct: 84.4 } }),
        child(3, "Campo Río Claro", { reports: { coverage_pct: 96.7 } }),
        child(4, "Campo Sierra Verde", { reports: { coverage_pct: 70 }, operational: 14, nonOperational: 3 }),
        child(5, "Campo Meseta Sur", { reports: { coverage_pct: 96.7 } }),
      ],
      true,
    );

    expect(ranked.map((row) => row.child.name)).toEqual([
      "Campo Sierra Verde",
      "Campo Valle Alto",
      "Campo Meseta Sur",
      "Campo Río Claro",
      "Campo Los Pinos",
    ]);
  });
});

describe("clubs on Inicio", () => {
  it("reads a club that does not operate before its reports", () => {
    expect(clubHomeState(child(1, "Club Betel", { operational: 0, nonOperational: 1 }), true)).toBe("nonOperational");
    expect(clubHomeState(child(2, "Club Lucero", { reports: { submitted_sections: 1, missing_sections: 1 } }), true)).toBe("missingReport");
    expect(clubHomeState(child(2, "Club Lucero", { reports: { submitted_sections: 1, missing_sections: 1 } }), false)).toBe("ok");
    expect(clubHomeState(child(3, "Club Orión"), true)).toBe("ok");
  });

  it("orders clubs that owe reports first, then the ones that do not operate", () => {
    const ranked = rankClubs(
      [
        child(1, "Club Orión"),
        child(2, "Club Betel", { operational: 0, nonOperational: 1 }),
        child(3, "Club Lucero", { reports: { submitted_sections: 1, missing_sections: 1 } }),
        child(4, "Club Peregrinos", { reports: { submitted_sections: 0, missing_sections: 2 } }),
      ],
      true,
    );
    expect(ranked.map((row) => row.club.name)).toEqual(["Club Peregrinos", "Club Lucero", "Club Betel", "Club Orión"]);
  });
});

describe("homeLayoutKind", () => {
  it("gives the pastor his own Inicio", () => {
    expect(homeLayoutKind(buildAuthUser({ roles: ["pastor"], permissions: ["dashboard:read"] }))).toBe("pastor");
  });

  it("dispatches for a field and supervises for wider territories", () => {
    expect(homeLayoutKind(buildAuthUser({ roles: ["director-lf"] }))).toBe("dispatch");
    expect(homeLayoutKind(buildAuthUser({ roles: ["director-union"] }))).toBe("supervise");
    expect(homeLayoutKind(buildAuthUser({ roles: ["super-admin"] }))).toBe("supervise");
  });
});

describe("firstAccessibleHref", () => {
  it("checks the path without its query", () => {
    mockCanAccess.mockImplementation((_user, path) => path === "/dashboard/clubs/validations");
    expect(firstAccessibleHref(buildAuthUser({ roles: ["director-lf"] }), ["/dashboard/x", "/dashboard/clubs/validations?tab=honors"])).toBe(
      "/dashboard/clubs/validations?tab=honors",
    );
  });
});

describe("class formation grouping", () => {
  const item = (
    class_id: number,
    club_type_id: number,
    club_type_name: string,
    enrollment_count: number,
    display_order = class_id,
  ) => ({
    class_id,
    class_name: `Clase ${class_id}`,
    club_type_id,
    club_type_name,
    display_order,
    enrollment_count,
  });

  it("colors each club type with its section token", () => {
    expect(clubTypeColor("Aventureros", 0)).toBe("var(--section-aventureros)");
    expect(clubTypeColor("Conquistadores", 0)).toBe("var(--section-conquistadores)");
    expect(clubTypeColor("Guías Mayores", 0)).toBe("var(--section-guias)");
    expect(clubTypeColor("Pathfinders", 2)).toBe("var(--chart-3)");
  });

  it("groups by club type in display order and drops empty classes", () => {
    const groups = groupClassesByClubType([
      item(3, 2, "Conquistadores", 4, 2),
      item(1, 2, "Conquistadores", 6, 1),
      item(2, 2, "Conquistadores", 0, 3),
      item(7, 1, "Aventureros", 3, 4),
      item(9, 5, "Otro club", 1, 5),
    ]);

    expect(groups.map((group) => [group.name, group.total, group.color])).toEqual([
      ["Conquistadores", 10, "var(--section-conquistadores)"],
      ["Aventureros", 3, "var(--section-aventureros)"],
      ["Otro club", 1, "var(--chart-1)"],
    ]);
    expect(groups[0]?.items.map((row) => row.class_id)).toEqual([1, 3]);
  });
});

describe("clubHomeState (report not sent)", () => {
  it("counts a draft as not sent even though a record exists", () => {
    const club = child(1, "A", { reports: { expected_sections: 2, submitted_sections: 1, draft_sections: 1, missing_sections: 0 } });
    expect(clubHomeState(club, true)).toBe("missingReport");
  });
});
