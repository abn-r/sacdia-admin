import type { StatusIntent } from "@/components/ui/status-badge";
import type { PaymentOrderStatus } from "@/lib/api/field-payment-orders";

/** Intent of the status chip of a payment order, shared by every order screen. */
export const ORDER_STATUS_INTENT: Record<PaymentOrderStatus, StatusIntent> = {
  ISSUED: "info",
  PROOF_SUBMITTED: "warning",
  APPROVED: "success",
  PROOF_REJECTED: "destructive",
  CANCELLED: "neutral",
  EXPIRED: "neutral",
};
