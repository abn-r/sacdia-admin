import { describe, expect, it } from "vitest";

import { buildAuthUser } from "@/lib/auth/testing/auth-user-fixture";

import { viewerKindOf } from "./viewer-kind";

describe("viewerKindOf", () => {
  it("local field authorities are the field", () => {
    expect(viewerKindOf(buildAuthUser({ roles: ["director-lf"] }))).toBe("field");
    expect(viewerKindOf(buildAuthUser({ roles: ["assistant-lf"] }))).toBe("field");
  });

  it("a pastor-only user is the pastor", () => {
    expect(viewerKindOf(buildAuthUser({ roles: ["pastor"] }))).toBe("pastor");
  });

  it("super-admin, admins and union roles are other", () => {
    expect(viewerKindOf(buildAuthUser({ roles: ["super-admin"] }))).toBe("other");
    expect(viewerKindOf(buildAuthUser({ roles: ["admin"] }))).toBe("other");
    expect(viewerKindOf(buildAuthUser({ roles: ["director-union"] }))).toBe("other");
  });
});
