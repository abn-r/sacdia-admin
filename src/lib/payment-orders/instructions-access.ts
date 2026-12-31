import { isSuperAdminUser } from "@/lib/auth/roles";
import { canCapability } from "@/lib/auth/screen-catalog";
import { resolveAdminTerritoryScope } from "@/lib/auth/territory-scope";
import type { AuthUser } from "@/lib/auth/types";

export type PaymentInstructionsAccess = {
  /** May save the payment instructions of some Local Field. */
  canConfigure: boolean;
  /** Has no field of its own: the form asks which field it is writing. */
  requiresLocalFieldId: boolean;
  /** The only field it may write; `null` when it picks one. */
  ownLocalFieldId: number | null;
};

const NO_ACCESS: PaymentInstructionsAccess = {
  canConfigure: false,
  requiresLocalFieldId: false,
  ownLocalFieldId: null,
};

/**
 * Who the API lets write `field_payment_order_configs`
 * (`FieldPaymentOrderConfigsService.resolveTargetLocalField`): an actor
 * anchored to a Local Field writes its own, a super-admin without a field
 * names one. The permission alone is not enough: an `admin` anchored to a
 * union or a division holds it and still gets a 403.
 */
export function resolvePaymentInstructionsAccess(
  user: AuthUser | null | undefined,
): PaymentInstructionsAccess {
  if (!user || !canCapability(user, "payment-orders", "configure_payment_instructions")) {
    return NO_ACCESS;
  }
  const scope = resolveAdminTerritoryScope(user);
  if (scope.level === "local_field") {
    return {
      canConfigure: true,
      requiresLocalFieldId: false,
      ownLocalFieldId: scope.localFieldId,
    };
  }
  if (scope.level === "all" && isSuperAdminUser(user)) {
    return { canConfigure: true, requiresLocalFieldId: true, ownLocalFieldId: null };
  }
  return NO_ACCESS;
}

/** May this actor write the payment instructions of `localFieldId`? */
export function canConfigurePaymentInstructionsOf(
  access: PaymentInstructionsAccess,
  localFieldId: number,
): boolean {
  if (!access.canConfigure) return false;
  return access.requiresLocalFieldId || access.ownLocalFieldId === localFieldId;
}
