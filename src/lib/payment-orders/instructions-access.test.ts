import { describe, expect, it } from "vitest";

import { FIELD_PAYMENT_ORDERS_CONFIGURE } from "@/lib/auth/permissions";
import { buildAuthUser } from "@/lib/auth/testing/auth-user-fixture";
import {
  canConfigurePaymentInstructionsOf,
  resolvePaymentInstructionsAccess,
} from "@/lib/payment-orders/instructions-access";

const PERMISSIONS = [FIELD_PAYMENT_ORDERS_CONFIGURE];

describe("resolvePaymentInstructionsAccess", () => {
  it("lets a Local Field director write the instructions of its own field", () => {
    const user = buildAuthUser({
      roles: ["director-lf"],
      permissions: PERMISSIONS,
      scope: { local_field: { id: 4 } },
    });
    const access = resolvePaymentInstructionsAccess(user);
    expect(access).toEqual({ canConfigure: true, requiresLocalFieldId: false, ownLocalFieldId: 4 });
    expect(canConfigurePaymentInstructionsOf(access, 4)).toBe(true);
    expect(canConfigurePaymentInstructionsOf(access, 5)).toBe(false);
  });

  it("makes a super-admin without a field pick one", () => {
    const user = buildAuthUser({ roles: ["super-admin"], permissions: PERMISSIONS });
    const access = resolvePaymentInstructionsAccess(user);
    expect(access).toEqual({ canConfigure: true, requiresLocalFieldId: true, ownLocalFieldId: null });
    expect(canConfigurePaymentInstructionsOf(access, 5)).toBe(true);
  });

  it("denies an admin anchored to a union even with the permission (the API answers 403)", () => {
    const user = buildAuthUser({
      roles: ["admin"],
      permissions: PERMISSIONS,
      scope: { union: { id: 20 } },
    });
    const access = resolvePaymentInstructionsAccess(user);
    expect(access.canConfigure).toBe(false);
    expect(canConfigurePaymentInstructionsOf(access, 4)).toBe(false);
  });

  it("denies a union director without the permission", () => {
    const user = buildAuthUser({ roles: ["director-union"], scope: { union: { id: 20 } } });
    expect(resolvePaymentInstructionsAccess(user).canConfigure).toBe(false);
  });

  it("denies a missing user", () => {
    expect(resolvePaymentInstructionsAccess(null).canConfigure).toBe(false);
  });
});
