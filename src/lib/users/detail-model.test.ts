import { describe, expect, it } from "vitest";
import type { PostRegistrationStatus } from "@/lib/api/post-registration";
import {
  applicablePostRegistrationSteps,
  availableUserDetailTabs,
  legacyUserDetailTabRedirect,
  isStepForceable,
  resolveUserDetailTab,
  summarizePostRegistration,
  toSectionLoad,
} from "./detail-model";

function status(overrides: Partial<PostRegistrationStatus> = {}): PostRegistrationStatus {
  return {
    complete: false,
    steps: { profilePicture: false, personalInfo: false, clubSelection: false },
    nextStep: "profilePicture",
    dateCompleted: null,
    ...overrides,
  };
}

describe("availableUserDetailTabs", () => {
  it("hides the history without its gate", () => {
    expect(availableUserDetailTabs({ canSeeHistory: false })).toEqual([
      "perfil",
      "formacion",
      "cuenta",
    ]);
  });

  it("shows the four tabs with the history gate", () => {
    expect(availableUserDetailTabs({ canSeeHistory: true })).toEqual([
      "perfil",
      "formacion",
      "cuenta",
      "historial",
    ]);
  });
});

describe("resolveUserDetailTab", () => {
  const tabs = availableUserDetailTabs({ canSeeHistory: false });

  it("defaults to the profile", () => {
    expect(resolveUserDetailTab(undefined, tabs)).toBe("perfil");
  });

  it("honors a visible tab, including from an array", () => {
    expect(resolveUserDetailTab("cuenta", tabs)).toBe("cuenta");
    expect(resolveUserDetailTab(["formacion", "x"], tabs)).toBe("formacion");
  });

  it("a gated or unknown tab falls back instead of widening access", () => {
    expect(resolveUserDetailTab("historial", tabs)).toBe("perfil");
    expect(resolveUserDetailTab("nope", tabs)).toBe("perfil");
  });
});

describe("legacyUserDetailTabRedirect", () => {
  it.each([
    ["summary", "perfil"],
    ["data", "perfil"],
    ["health", "perfil"],
    ["honors", "formacion"],
    ["classes", "formacion"],
    ["access", "cuenta"],
    ["post-registration", "cuenta"],
  ])("%s redirects to %s", (legacy, next) => {
    expect(legacyUserDetailTabRedirect(legacy)).toBe(next);
  });

  it("reads the first value of an array", () => {
    expect(legacyUserDetailTabRedirect(["access", "x"])).toBe("cuenta");
  });

  it("does not redirect the new tabs, unknown values or a missing tab", () => {
    expect(legacyUserDetailTabRedirect("perfil")).toBeNull();
    expect(legacyUserDetailTabRedirect("historial")).toBeNull();
    expect(legacyUserDetailTabRedirect("toString")).toBeNull();
    expect(legacyUserDetailTabRedirect(undefined)).toBeNull();
  });
});

describe("summarizePostRegistration", () => {
  it("lists what is missing, in step order", () => {
    expect(
      summarizePostRegistration(
        status({ steps: { profilePicture: true, personalInfo: false, clubSelection: false } }),
      ),
    ).toEqual({ state: "pending", missing: ["personalInfo", "clubSelection"] });
  });

  it("is complete when the flag says so, even with stale steps", () => {
    expect(summarizePostRegistration(status({ complete: true }))).toEqual({
      state: "complete",
      missing: [],
    });
  });

  it("club_exempt ignores the club step", () => {
    expect(
      summarizePostRegistration(
        status({
          onboarding_mode: "club_exempt",
          steps: { profilePicture: true, personalInfo: true, clubSelection: false },
        }),
      ),
    ).toEqual({ state: "complete", missing: [] });
  });

  it("panel_only is not applicable and has nothing missing", () => {
    expect(summarizePostRegistration(status({ onboarding_mode: "panel_only" }))).toEqual({
      state: "not_applicable",
      missing: [],
    });
    expect(applicablePostRegistrationSteps("panel_only")).toEqual([]);
  });

  it("only steps 1 and 2 can be forced", () => {
    expect(isStepForceable("profilePicture")).toBe(true);
    expect(isStepForceable("personalInfo")).toBe(true);
    expect(isStepForceable("clubSelection")).toBe(false);
  });
});

describe("toSectionLoad", () => {
  it("keeps a failure distinguishable from an empty value", () => {
    const boom = new Error("x");
    expect(toSectionLoad({ status: "fulfilled", value: [] })).toEqual({ ok: true, value: [] });
    expect(toSectionLoad({ status: "rejected", reason: boom })).toEqual({ ok: false, error: boom });
  });
});
