import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { MapPin, SearchX } from "lucide-react";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { errorStateFromError } from "@/lib/api/error-state";
import { getOrderV2, listReceiptsV2 } from "@/lib/api/materials";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { isNotFound, isScopeMissing } from "@/lib/materials/errors";
import { isUuid } from "@/lib/materials/order-state";
import { renderNow } from "@/lib/materials/queue";
import { MATERIALS_ORDERS_HREF } from "@/lib/materials/routes";
import { OrderView } from "./_components/order-view";

type Params = Promise<{ orderId: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("materials.order");
  return { title: t("metaTitle") };
}

export default async function MaterialOrderPage({ params }: { params: Params }) {
  const { orderId } = await params;
  if (!isUuid(orderId)) notFound();

  const user = await requireAdminUser();
  if (!canViewScreen(user, "materials-inbox")) redirect("/dashboard");

  const t = await getTranslations("materials.order");
  const [orderResult, receiptsResult] = await Promise.allSettled([getOrderV2(orderId), listReceiptsV2(orderId)]);
  const breadcrumbs = [{ label: t("breadcrumb"), href: MATERIALS_ORDERS_HREF }];

  if (orderResult.status === "rejected") {
    const reason: unknown = orderResult.reason;
    if (isNotFound(reason)) {
      return (
        <div className="space-y-6">
          <PageHeader breadcrumbs={breadcrumbs} />
          <ErrorState
            kind="notFound"
            icon={SearchX}
            title={t("notFound.title")}
            actions={
              <Button asChild variant="outline">
                <Link href={MATERIALS_ORDERS_HREF}>{t("notFound.back")}</Link>
              </Button>
            }
          />
        </div>
      );
    }
    if (isScopeMissing(reason)) {
      return (
        <div className="space-y-6">
          <PageHeader breadcrumbs={breadcrumbs} />
          <ErrorState kind="forbidden" icon={MapPin} title={t("errors.scopeMissing")} />
        </div>
      );
    }
    const failure = errorStateFromError(reason);
    return (
      <div className="space-y-6">
        <PageHeader breadcrumbs={breadcrumbs} />
        <ErrorState
          kind={failure.kind}
          {...(failure.detail ? { detail: failure.detail } : {})}
          title={t("error.title")}
          retry
        />
      </div>
    );
  }

  return (
    <OrderView
      initialOrder={orderResult.value}
      initialReceipts={receiptsResult.status === "fulfilled" ? receiptsResult.value : []}
      receiptsFailed={receiptsResult.status === "rejected"}
      now={renderNow()}
    />
  );
}
