import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Eye, MapPin, Package, Plus } from "lucide-react";
import { QuietNote } from "@/components/materials/quiet-note";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { UrlTabs } from "@/components/shared/url-tabs";
import { Button } from "@/components/ui/button";
import { errorStateFromError } from "@/lib/api/error-state";
import { listCategoriesAdminV2, listCollection, listInventoryV2 } from "@/lib/api/materials";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { catalogQuery, parseCatalogParams } from "@/lib/materials/catalog-state";
import { isScopeMissing } from "@/lib/materials/errors";
import { MATERIALS_CATALOG_HREF, MATERIALS_CATEGORIES_HREF } from "@/lib/materials/routes";
import type { MaterialInventoryList } from "@/lib/types/materials";
import { CatalogFieldSelect } from "./_components/catalog-filters";
import { CatalogView } from "./_components/catalog-view";
import { CategoriesTab } from "./_components/categories-tab";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const WARN_TEXT = "font-medium text-warning-foreground dark:text-warning";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("materials.catalog");
  return { title: t("metaTitle") };
}

function settledValue<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === "fulfilled" ? result.value : null;
}

export default async function CatalogPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "materials-inventory")) redirect("/dashboard");

  const t = await getTranslations("materials.catalog");
  const state = parseCatalogParams(await searchParams);

  // C1 answers who operates (`viewer`) even when the products tab is not shown.
  const [listResult, categoriesResult, collectionResult] = await Promise.allSettled([
    listInventoryV2(state.tab === "products" ? catalogQuery(state) : { pageSize: 1, active: "all" }),
    state.tab === "categories" ? listCategoriesAdminV2() : Promise.resolve(null),
    listCollection(),
  ]);

  const scopeFailure = [listResult, categoriesResult].find(
    (r) => r.status === "rejected" && isScopeMissing(r.reason),
  );
  if (scopeFailure) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <ErrorState kind="forbidden" icon={MapPin} title={t("scope.title")} description={t("scope.description")} />
      </div>
    );
  }

  const list = settledValue(listResult);
  const canOperate = list?.viewer.can_operate ?? false;
  const multiField = list?.viewer.multi_field ?? false;
  const fields = (settledValue(collectionResult) ?? []).map((item) => ({
    local_field_id: item.local_field.local_field_id,
    name: item.local_field.name,
  }));
  const fieldName =
    state.field !== null ? (fields.find((f) => f.local_field_id === state.field)?.name ?? null) : null;
  const showField = multiField || (state.field !== null && fields.length > 1);
  const chooseField = state.tab === "products" && multiField && state.field === null;

  const bold = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

  const actions = canOperate ? (
    state.tab === "categories" ? (
      <Button asChild>
        <Link href={`${MATERIALS_CATEGORIES_HREF}/new`}>
          <Plus className="size-4" aria-hidden="true" />
          {t("newCategory")}
        </Link>
      </Button>
    ) : (
      <Button asChild>
        <Link href={`${MATERIALS_CATALOG_HREF}/new`}>
          <Plus className="size-4" aria-hidden="true" />
          {t("newProduct")}
        </Link>
      </Button>
    )
  ) : null;

  let description: ReactNode = null;
  if (!list) description = t("finding.error");
  else if (chooseField) description = t("finding.chooseField");
  else if (state.tab === "products") description = finding(t, list, fields.length > 1 ? fieldName : null);

  const readOnlyNote =
    !canOperate && state.tab === "products" ? (
      <QuietNote icon={Eye}>{t.rich("notes.readOnly", { b: bold })}</QuietNote>
    ) : null;

  let body: ReactNode;
  if (state.tab === "categories") {
    const categories = settledValue(categoriesResult);
    body = (
      <CategoriesTab
        categories={categories ?? []}
        canOperate={canOperate}
        loadFailure={
          categories ? null : errorStateFromError((categoriesResult as PromiseRejectedResult).reason)
        }
      />
    );
  } else if (chooseField) {
    body = (
      <div className="space-y-4">
        <CatalogFieldSelect value={null} fields={fields} />
        <div
          className="flex flex-col items-center gap-2 rounded-xl bg-card px-6 py-12 text-center shadow-card"
          data-slot="catalog-choose-field"
        >
          <Package className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">{t("filters.chooseField")}</p>
          <p className="max-w-md text-sm text-muted-foreground">{t("empty.chooseField")}</p>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="space-y-4">
        {readOnlyNote}
        <CatalogView
          state={state}
          rows={list?.data ?? []}
          total={list?.total ?? 0}
          {...(list ? { pageSize: list.pageSize } : {})}
          byCategory={list?.counts.by_category ?? []}
          counts={list ? list.counts : null}
          canOperate={canOperate}
          showField={showField}
          fields={fields}
          loadFailure={list ? null : errorStateFromError((listResult as PromiseRejectedResult).reason)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={description} actions={actions} />
      <div className="space-y-5">
        <UrlTabs
          ariaLabel={t("tabs.label")}
          defaultValue="products"
          value={state.tab}
          tabs={[
            { value: "products", label: t("tabs.stock") },
            { value: "categories", label: t("tabs.categories") },
          ]}
        />
        {body}
      </div>
    </div>
  );
}

/** «12 productos[ en el Campo Norte] · 2 agotados · 3 con pocas existencias». */
function finding(
  t: Awaited<ReturnType<typeof getTranslations<"materials.catalog">>>,
  list: MaterialInventoryList,
  fieldName: string | null,
): ReactNode {
  const { total, agotados, pocas } = list.counts;
  if (total === 0) return t("finding.none");
  return (
    <span>
      <b className="font-semibold text-foreground">
        {fieldName
          ? t("finding.productsIn", { count: total, field: fieldName })
          : t("finding.products", { count: total })}
      </b>
      {agotados > 0 ? (
        <>
          {" · "}
          <span className="font-medium text-destructive">{t("finding.agotados", { count: agotados })}</span>
        </>
      ) : null}
      {pocas > 0 ? (
        <>
          {" · "}
          <span className={WARN_TEXT}>{t("finding.pocas", { count: pocas })}</span>
        </>
      ) : null}
    </span>
  );
}
