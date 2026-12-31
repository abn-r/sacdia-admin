import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { InventoryLanding } from "@/components/inventory/inventory-landing";
import { PageHeader } from "@/components/shared/page-header";
import { TerritoryUnconfigured } from "@/components/shared/territory-unconfigured";
import { errorStateFromError } from "@/lib/api/error-state";
import { getInventorySummary, type InventorySummaryClub } from "@/lib/api/inventory";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { isInventoryScopeMissing } from "@/lib/inventory/errors";
import { summaryFields } from "@/lib/inventory/overview";
import { inventoryClubHref, legacyInventoryHref, positiveIntParam } from "@/lib/inventory/routes";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const WARN_TEXT = "font-medium text-warning-foreground dark:text-warning";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory.landing");
  return { title: t("metaTitle") };
}

/** «Inventario de clubes»: the clubs of the actor's territory (I1). */
export default async function InventoryPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "club-inventory")) redirect("/dashboard");

  const raw = await searchParams;
  // Old club-context links (`?club=&section=`) open the club page.
  const legacy = legacyInventoryHref(raw);
  if (legacy) redirect(legacy);

  const t = await getTranslations("inventory.landing");
  const fieldParam = positiveIntParam(raw.field);

  // One read of the whole territory: the field select needs every field even while one is chosen.
  const [summaryResult] = await Promise.allSettled([getInventorySummary()]);

  if (summaryResult.status === "rejected") {
    if (isInventoryScopeMissing(summaryResult.reason)) return <TerritoryUnconfigured />;
    const failure = errorStateFromError(summaryResult.reason);
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("finding.error")} />
        <InventoryLanding clubs={null} loadFailure={failure} multiField={false} fields={[]} fieldFilter={null} />
      </div>
    );
  }

  const summary = summaryResult.value;
  const fields = summaryFields(summary.clubs);
  const fieldFilter =
    summary.viewer.multi_field && fieldParam !== null && fields.some((f) => f.local_field_id === fieldParam)
      ? fieldParam
      : null;
  const clubs: InventorySummaryClub[] =
    fieldFilter === null ? summary.clubs : summary.clubs.filter((c) => c.local_field.local_field_id === fieldFilter);

  // A reader with a single club in reach goes straight to it.
  if (fieldFilter === null && summary.clubs.length === 1) {
    redirect(inventoryClubHref(summary.clubs[0]!.club_id));
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={await finding(clubs, fields, fieldFilter)} />
      <InventoryLanding
        clubs={clubs}
        loadFailure={null}
        multiField={summary.viewer.multi_field}
        fields={fields}
        fieldFilter={fieldFilter}
      />
    </div>
  );
}

/** «2 clubes piden atención · 3 artículos en mal estado · 12 clubes en Campo Orión». */
async function finding(
  clubs: InventorySummaryClub[],
  fields: Array<{ local_field_id: number; name: string }>,
  fieldFilter: number | null,
): Promise<ReactNode> {
  const t = await getTranslations("inventory.landing.finding");
  const asking = clubs.filter((c) => c.attention).length;
  const bad = clubs.reduce((sum, c) => sum + c.bad, 0);
  const shownFields = new Set(clubs.map((c) => c.local_field.local_field_id));
  const fieldName =
    fieldFilter !== null
      ? fields.find((f) => f.local_field_id === fieldFilter)?.name
      : shownFields.size === 1
        ? clubs[0]?.local_field.name
        : undefined;
  const parts: ReactNode[] = [
    <b key="ask" className="font-semibold text-foreground">
      {asking > 0 ? t("attention", { count: asking }) : t("none")}
    </b>,
  ];
  if (bad > 0) {
    parts.push(
      <span key="bad" className={WARN_TEXT}>
        {t("bad", { count: bad })}
      </span>,
    );
  }
  parts.push(
    <span key="scope">
      {fieldName
        ? t("scopeField", { count: clubs.length, field: fieldName })
        : t("scopeMany", { count: clubs.length, fields: shownFields.size })}
    </span>,
  );
  return (
    <span>
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 ? " · " : null}
          {part}
        </span>
      ))}
    </span>
  );
}
