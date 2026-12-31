import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { PageHeader } from "@/components/shared/page-header";
import { TerritoryUnconfigured } from "@/components/shared/territory-unconfigured";
import { ResourcesView } from "@/components/resources/resources-view";
import { getApiErrorCode } from "@/lib/api/action-error";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import {
  getResourcesSummary,
  listResourceCategories,
  listResourceTrash,
  listResources,
  type ResourceCategory,
  type ResourceItem,
  type ResourcePage,
  type ResourceTrashItem,
  type ResourcesSummary,
} from "@/lib/api/resources";
import { requireAdminUser } from "@/lib/auth/session";
import { loadClubTypes, resourcesAccess, resourcesViewer } from "@/lib/resources/page-data";
import { parseResourceFilters, parseResourceView, toListQuery } from "@/lib/resources/resource-query";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const SCOPE_MISSING = "ADMIN_USER_SCOPE_MISSING";

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const t = await getTranslations("ops.resources");
  // The old categories page is this sheet now: the tab keeps its name.
  const categories = (await searchParams).sheet === "categories";
  return { title: categories ? t("categories.title") : t("title") };
}

/**
 * Recursos (contract §5.1, §5.3): «Publicados» / «Eliminados» (`?view=deleted`),
 * one sheet per resource (`?resource=<id>`) and the categories sheet
 * (`?sheet=categories`). The first page renders on the server; the rest
 * follows the URL on the client.
 */
export default async function ResourcesPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdminUser();
  const t = await getTranslations("ops.resources");
  const access = resourcesAccess(user);
  if (!access.read) return <PageAccessForbidden title={t("title")} />;

  const raw = await searchParams;
  const filters = parseResourceFilters(raw);
  const view = parseResourceView(raw, access.restore);
  const query = toListQuery(filters, view);

  const [listResult, summaryResult, categoriesResult, clubTypes] = await Promise.allSettled([
    view === "deleted" ? listResourceTrash(query) : listResources(query),
    getResourcesSummary({}),
    access.categories.read
      ? listResourceCategories({ includeInactive: access.categories.update, with_counts: true })
      : Promise.resolve([] as ResourceCategory[]),
    loadClubTypes(),
  ]);

  let list: ResourcePage<ResourceItem | ResourceTrashItem> | null = null;
  let failure: ErrorStateFromError | null = null;
  if (listResult.status === "fulfilled") list = listResult.value;
  else {
    if (getApiErrorCode(listResult.reason) === SCOPE_MISSING) {
      return (
        <div className="space-y-6">
          <PageHeader title={t("title")} />
          <TerritoryUnconfigured />
        </div>
      );
    }
    failure = errorStateFromError(listResult.reason);
  }
  const summary: ResourcesSummary | null = summaryResult.status === "fulfilled" ? summaryResult.value : null;

  return (
    <ResourcesView
      initialList={list}
      initialError={failure}
      initialSummary={summary}
      initialFilters={filters}
      initialView={view}
      initialCategories={categoriesResult.status === "fulfilled" ? categoriesResult.value : []}
      categoriesFailed={categoriesResult.status === "rejected"}
      clubTypes={clubTypes.status === "fulfilled" ? clubTypes.value : []}
      access={access}
      viewer={resourcesViewer(user)}
    />
  );
}
