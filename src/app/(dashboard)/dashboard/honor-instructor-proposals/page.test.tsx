import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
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
vi.mock("@/components/shared/page-access-forbidden", () => ({
  PageAccessForbidden: () => <div data-testid="forbidden" />,
}));

import HonorInstructorProposalsPage from "./page";

beforeEach(() => screens.clear());
afterEach(() => vi.clearAllMocks());

describe("/dashboard/honor-instructor-proposals", () => {
  it("redirects a reviewer to the Instructores tab", async () => {
    screens.add("honor-instructor-proposals");
    screens.add("validations-investitures");
    await expect(HonorInstructorProposalsPage()).rejects.toThrow(
      "redirect:/dashboard/clubs/validations?tab=instructors",
    );
  });

  it("keeps the forbidden state for anyone without access", async () => {
    const element = (await HonorInstructorProposalsPage()) as React.ReactElement;
    expect((element.type as { name?: string }).name).toBe("PageAccessForbidden");
    screens.add("validations-investitures");
    const again = (await HonorInstructorProposalsPage()) as React.ReactElement;
    expect((again.type as { name?: string }).name).toBe("PageAccessForbidden");
  });
});
