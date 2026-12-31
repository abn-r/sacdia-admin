import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(`redirect:${href}`);
  },
}));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => ({ id: "u" }) }));

const screens = new Set<string>();
vi.mock("@/lib/auth/screen-catalog", () => ({
  canViewScreen: (_user: unknown, id: string) => screens.has(id),
}));
vi.mock("@/lib/api/catalogs", () => ({
  listClubTypes: async () => [{ club_type_id: 2, name: "Conquistadores" }],
}));
vi.mock("@/components/shared/page-access-forbidden", () => ({
  PageAccessForbidden: () => <div data-testid="forbidden" />,
}));
vi.mock("@/components/clubs/validations/validations-client", () => ({
  ValidationsClient: (props: unknown) => <div data-testid="client" data-props={JSON.stringify(props)} />,
}));

import ClubsValidationsPage from "./page";

async function run(params: Record<string, string | string[] | undefined>) {
  return ClubsValidationsPage({ searchParams: Promise.resolve(params) });
}

beforeEach(() => {
  screens.clear();
  screens.add("validations-investitures");
});
afterEach(() => vi.clearAllMocks());

describe("/dashboard/clubs/validations", () => {
  it("is forbidden without the screen, even for a proposals reviewer", async () => {
    screens.clear();
    screens.add("honor-instructor-proposals");
    const element = (await run({})) as React.ReactElement;
    expect((element.type as { name?: string }).name).toBe("PageAccessForbidden");
  });

  it("passes the access of each tab and the club types to the client", async () => {
    screens.add("honor-instructor-proposals");
    const element = (await run({ tab: "classes" })) as React.ReactElement<{
      access: unknown;
      clubTypes: unknown;
    }>;
    expect(element.props.access).toEqual({ queue: true, proposals: true });
    expect(element.props.clubTypes).toEqual([{ id: 2, name: "Conquistadores" }]);
  });

  it.each([
    ["pending", "/dashboard/clubs/validations"],
    ["evidence", "/dashboard/clubs/validations?tab=classes"],
    ["history", "/dashboard/clubs/validations?tab=resolved"],
    ["sections", "/dashboard/clubs/validations?tab=classes"],
  ])("sends the old ?tab=%s to %s", async (legacy, target) => {
    await expect(run({ tab: legacy })).rejects.toThrow(`redirect:${target}`);
  });

  it("keeps the other params when it canonicalises the tab", async () => {
    await expect(run({ tab: "evidence", q: "nudos", type: "honor" })).rejects.toThrow(
      "redirect:/dashboard/clubs/validations?q=nudos&tab=classes",
    );
  });

  it("keeps the redirect of the old certificates tab", async () => {
    await expect(run({ tab: "certificates" })).rejects.toThrow("redirect:/dashboard/certificate-bulk-imports");
  });

  it("falls back to the first tab when the actor cannot see the requested one", async () => {
    await expect(run({ tab: "instructors" })).rejects.toThrow("redirect:/dashboard/clubs/validations");
  });

  it("leaves a canonical URL alone", async () => {
    screens.add("honor-instructor-proposals");
    await expect(run({ tab: "instructors", q: "x", page: "2" })).resolves.toBeTruthy();
  });
});
