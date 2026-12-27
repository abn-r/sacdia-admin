import { describe, expect, it } from "vitest";

import { localizeSidebarItems } from "./sidebar-i18n";
import { sidebarItems } from "./sidebar-items";
import { withVerifyOnlyMembership } from "./verify-only-membership";
import type { NavTranslator } from "@/lib/auth/screen-catalog/screen-title";

const t = Object.assign((key: string) => key, { has: () => true }) as unknown as NavTranslator;

const membershipTitle = (verifyOnly: boolean) =>
  localizeSidebarItems(withVerifyOnlyMembership(sidebarItems, verifyOnly), t)
    .flatMap((group) => group.items)
    .flatMap((item) => ("subItems" in item ? (item.subItems ?? []) : []))
    .find((sub) => sub.id === "requests-membership")?.title;

describe("withVerifyOnlyMembership", () => {
  it("names the entry like the page for whoever only verifies forms", () => {
    expect(membershipTitle(true)).toBe("sidebar.requests_consent_verify");
    expect(membershipTitle(false)).not.toBe("sidebar.requests_consent_verify");
  });
});
