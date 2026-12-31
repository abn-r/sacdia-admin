import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SearchX } from "lucide-react";
import { InventoryClubView } from "@/components/inventory/inventory-club-view";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { TerritoryUnconfigured } from "@/components/shared/territory-unconfigured";
import { Button } from "@/components/ui/button";
import { errorStateFromError } from "@/lib/api/error-state";
import { getInventoryClubOverview } from "@/lib/api/inventory";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { isInventoryClubNotFound, isInventoryScopeMissing } from "@/lib/inventory/errors";
import { parseClubParams } from "@/lib/inventory/overview";
import { INVENTORY_HREF, positiveIntParam } from "@/lib/inventory/routes";

type Params = Promise<{ clubId: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory.club");
  return { title: t("metaTitle") };
}

/** One club's inventory (I2). Who may write comes from `viewer`, never from the bare permission. */
export default async function InventoryClubPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const clubId = positiveIntParam((await params).clubId);
  if (clubId === null) notFound();

  const user = await requireAdminUser();
  if (!canViewScreen(user, "club-inventory")) redirect("/dashboard");

  const t = await getTranslations("inventory.club");
  const tl = await getTranslations("inventory.landing");
  const query = parseClubParams(await searchParams);
  const [overviewResult] = await Promise.allSettled([getInventoryClubOverview(clubId)]);
  const breadcrumbs = [{ label: tl("breadcrumb"), href: INVENTORY_HREF }];

  if (overviewResult.status === "rejected") {
    const reason: unknown = overviewResult.reason;
    if (isInventoryScopeMissing(reason)) return <TerritoryUnconfigured />;
    if (isInventoryClubNotFound(reason)) {
      return (
        <div className="space-y-6">
          <PageHeader breadcrumbs={breadcrumbs} />
          <ErrorState
            kind="notFound"
            icon={SearchX}
            title={t("notFound.title")}
            description={t("notFound.text")}
            actions={
              <Button asChild variant="outline">
                <Link href={INVENTORY_HREF}>{t("notFound.back")}</Link>
              </Button>
            }
          />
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

  return <InventoryClubView overview={overviewResult.value} params={query} />;
}
