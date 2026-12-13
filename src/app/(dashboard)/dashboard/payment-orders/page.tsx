import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PaymentOrdersClient } from "@/components/payment-orders/payment-orders-client";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { listLocalFieldsForTerritory } from "@/lib/auth/territory-scope";
import { resolvePaymentInstructionsAccess } from "@/lib/payment-orders/instructions-access";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("payment_orders.page");
  return { title: t("title") };
}

export default async function PaymentOrdersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireAdminUser();
  const params = await searchParams;
  const rawOrderId = params.orderId;
  const orderId =
    typeof rawOrderId === "string" && rawOrderId.trim().length > 0
      ? rawOrderId.trim()
      : null;
  const t = await getTranslations("payment_orders");

  const tabs = {
    orders: canCapability(user, "payment-orders", "orders"),
  };
  // Capability plus territory: only who the API lets save sees the action.
  const instructionsAccess = resolvePaymentInstructionsAccess(user);
  const canConfigureInstructions = instructionsAccess.canConfigure;

  if (!canViewScreen(user, "payment-orders")) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={t("page.title")}
          description={t("page.description")}
        />
        <Alert variant="destructive">
          <AlertTitle>{t("gate.forbiddenTitle")}</AlertTitle>
          <AlertDescription>{t("gate.forbiddenDescription")}</AlertDescription>
        </Alert>
      </div>
    );
  }

  // Actors without a field of their own pick the field of the instructions.
  const requiresLocalFieldId = instructionsAccess.requiresLocalFieldId;
  const localFieldOptions = requiresLocalFieldId
    ? await listLocalFieldsForTerritory(user).catch(() => [])
    : [];

  return (
    <PaymentOrdersClient
      tabs={tabs}
      initialOrderId={orderId}
      canConfigureInstructions={canConfigureInstructions}
      requiresLocalFieldId={requiresLocalFieldId}
      localFieldOptions={localFieldOptions}
    />
  );
}
