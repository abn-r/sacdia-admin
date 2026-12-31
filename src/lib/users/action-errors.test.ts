import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/client";
import { passwordActionErrorKey, userActionErrorKey } from "./action-errors";

const fail = (status: number, code?: string) =>
  new ApiError("x", status, code ? { code } : null);

describe("userActionErrorKey", () => {
  it("maps the self-deactivation code", () => {
    expect(userActionErrorKey(fail(403, "ADMIN_USER_CANNOT_DEACTIVATE_SELF"))).toBe("selfDeactivate");
  });

  it("maps the tier rule to outranked", () => {
    expect(userActionErrorKey(fail(403, "GUARD_PERMISSION_DENIED"))).toBe("outranked");
  });

  it("maps a resend to a minor or dependent without email", () => {
    expect(userActionErrorKey(fail(400, "ADMIN_USER_INVITATION_NOT_APPLICABLE"))).toBe(
      "invitationNotApplicable",
    );
  });

  it("falls back by status, then generic", () => {
    expect(userActionErrorKey(fail(403))).toBe("forbidden");
    expect(userActionErrorKey(fail(404))).toBe("notFound");
    expect(userActionErrorKey(fail(500))).toBe("generic");
    expect(userActionErrorKey(new Error("boom"))).toBe("generic");
  });
});

describe("security actions", () => {
  it("maps a reset of a two-step that is not enabled", () => {
    expect(userActionErrorKey(fail(400, "ADMIN_USER_MFA_NOT_ENABLED"))).toBe("mfaNotEnabled");
  });

  it("reads ADMIN_USER_PASSWORD_NOT_SET as an account without password", () => {
    expect(passwordActionErrorKey(fail(409, "ADMIN_USER_PASSWORD_NOT_SET"))).toBe("noCredential");
  });

  it("reads a 404 of the password reset as the person not found", () => {
    expect(passwordActionErrorKey(fail(404))).toBe("notFound");
  });

  it("reads a 400 of the password reset as the password rule", () => {
    expect(passwordActionErrorKey(fail(400))).toBe("weakPassword");
  });

  it("keeps the tier rule and the generic fallback on the password reset", () => {
    expect(passwordActionErrorKey(fail(403, "GUARD_PERMISSION_DENIED"))).toBe("outranked");
    expect(passwordActionErrorKey(fail(500))).toBe("generic");
    expect(passwordActionErrorKey(new Error("x"))).toBe("generic");
  });
});
