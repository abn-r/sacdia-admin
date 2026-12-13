import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { ArrowLeft, Eye, MapPin } from "lucide-react";
import { QuietNote } from "@/components/materials/quiet-note";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { errorStateFromError } from "@/lib/api/error-state";
import { listCollection } from "@/lib/api/materials";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { collectionSummary, shortFieldName } from "@/lib/materials/collection-state";
import { isScopeMissing } from "@/lib/materials/errors";
import { MATERIALS_COLLECTION_HREF } from "@/lib/materials/routes";
import type { MaterialCollectionItem } from "@/lib/types/materials";
import { CollectionField, PAYMENT_INSTRUCTIONS_HREF } from "./_components/collection-field";
import { AccountChip, CollectionTable } from "./_components/collection-table";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("materials.collection");
  return { title: t("metaTitle") };
}

function fieldParam(raw: string | string[] | undefined): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d+$/.test(value)) return null;
  const n = Number.parseInt(value, 10);
  return n >= 1 ? n : null;
}

/** «Cobro y entrega»: one field → its page; several → a table, `?field=` opens one. */
export default async function CollectionPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "materials-collection")) redirect("/dashboard");

  const t = await getTranslations("materials.collection");
  const field = fieldParam((await searchParams).field);

  let items: MaterialCollectionItem[];
  try {
    items = await listCollection();
  } catch (error) {
    if (isScopeMissing(error)) {
      return (
        <div className="space-y-6">
          <PageHeader title={t("title")} />
          <ErrorState kind="forbidden" icon={MapPin} title={t("scope.title")} description={t("scope.description")} />
        </div>
      );
    }
    const failure = errorStateFromError(error);
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("finding.error")} />
        <ErrorState
          kind={failure.kind}
          {...(failure.detail ? { detail: failure.detail } : {})}
          title={t("error")}
          retry
        />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <div className="flex flex-col items-center gap-2 rounded-xl bg-card px-6 py-12 text-center shadow-card">
          <MapPin className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">{t("empty")}</p>
        </div>
      </div>
    );
  }

  const multi = items.length > 1;

  if (field !== null || !multi) {
    const item = field !== null ? items.find((i) => i.local_field.local_field_id === field) : items[0];
    if (!item) {
      return (
        <div className="space-y-6">
          <PageHeader title={t("title")} />
          <div className="flex flex-col items-center gap-3 rounded-xl bg-card px-6 py-12 text-center shadow-card">
            <MapPin className="size-6 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium">{t("outOfReach")}</p>
            <Button asChild variant="outline" size="sm">
              <Link href={MATERIALS_COLLECTION_HREF}>
                <ArrowLeft className="size-4" aria-hidden="true" />
                {t("back")}
              </Link>
            </Button>
          </div>
        </div>
      );
    }
    return <FieldPage t={t} item={item} multi={multi} />;
  }

  const format = await getFormatter();
  const summary = collectionSummary(items);
  const canConfigureAny = items.some((i) => i.viewer.can_configure);
  const bold = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;
  const link = (chunks: ReactNode) => (
    <Link href={PAYMENT_INSTRUCTIONS_HREF} className="font-medium text-primary underline-offset-4 hover:underline">
      {chunks}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={
          <span>
            {t.rich("finding.many", { ready: summary.ready, total: summary.total, b: bold })}
            {summary.missing.length > 0 ? (
              <>
                {" · "}
                <span className="font-medium text-warning-foreground dark:text-warning">
                  {summary.missing.length > 3
                    ? t("finding.withoutCount", { count: summary.missing.length })
                    : t("finding.without", { names: format.list(summary.missing, { type: "conjunction" }) })}
                </span>
              </>
            ) : null}
          </span>
        }
      />
      {canConfigureAny ? null : (
        <QuietNote icon={Eye}>{t.rich("readOnly", { b: bold })}</QuietNote>
      )}
      <CollectionTable items={items} />
      <QuietNote>{canConfigureAny ? t.rich("noteEdit", { link }) : t("noteRead")}</QuietNote>
    </div>
  );
}

function FieldPage({
  t,
  item,
  multi,
}: {
  t: Awaited<ReturnType<typeof getTranslations<"materials.collection">>>;
  item: MaterialCollectionItem;
  multi: boolean;
}) {
  const name = item.local_field.name;
  const bold = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

  return (
    <div className="space-y-6">
      <PageHeader
        title={multi ? t("titleField", { field: shortFieldName(name) }) : t("title")}
        {...(multi
          ? { breadcrumbs: [{ label: t("title"), href: MATERIALS_COLLECTION_HREF }, { label: name }] }
          : {})}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <AccountChip status={item.account_status} />
            <span>
              {item.account_status === "ready" && item.account
                ? t("finding.source", { field: name, source: item.account.source })
                : t("finding.missing", { field: name })}
            </span>
          </span>
        }
      />
      {item.viewer.can_configure ? null : <QuietNote icon={Eye}>{t.rich("readOnly", { b: bold })}</QuietNote>}
      <CollectionField item={item} />
    </div>
  );
}
