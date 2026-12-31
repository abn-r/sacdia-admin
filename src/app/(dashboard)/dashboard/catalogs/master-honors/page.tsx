import type { Metadata } from "next";
import { Trophy } from "lucide-react";
import { getTranslations } from "next-intl/server";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const PhaseECatalogCrudPage = dynamic(
  () =>
    import("@/components/catalogs/phase-e-catalog-crud-page").then((m) => ({
      default: m.PhaseECatalogCrudPage,
    })),
  {
    loading: () => (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48 rounded-md" />
          <Skeleton className="h-9 w-28 rounded-md" />
        </div>
        <Skeleton className="h-10 w-full rounded-md" />
        <Skeleton className="h-12 w-full rounded-md" />
        <Skeleton className="h-12 w-full rounded-md" />
        <Skeleton className="h-12 w-full rounded-md" />
        <Skeleton className="h-12 w-full rounded-md" />
      </div>
    ),
  }
);
import { listAdminHonorCategories } from "@/lib/api/admin-honor-categories";
import { listAdminHonorsCatalog } from "@/lib/api/admin-honors-catalog";
import { listAdminDivisions } from "@/lib/api/admin-divisions";
import { listAdminMasterHonors } from "@/lib/api/phase-e-catalogs";
import { extractItems, readParam, readPositiveNumberParam, paginateLoadedItems } from "@/lib/phase-e-catalogs/fetch-helpers";
import { filterByStatus, otherStatusTotal, readStatus, statusCounts } from "@/lib/phase-e-catalogs/status-counts";
import { CatalogEditorForbidden } from "@/components/catalogs/catalog-editor-forbidden";
import { CatalogLoadError } from "@/components/catalogs/catalog-load-error";
import { catalogLoadFailure, type CatalogLoadFailure } from "@/lib/catalogs/load-failure";
import { requireAdminUser } from "@/lib/auth/session";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import {
  createMasterHonorAction,
  updateMasterHonorAction,
  deleteMasterHonorAction,
  reactivateMasterHonorAction,
  recalculateMasterHonorAction,
} from "@/lib/phase-e-catalogs/actions";
import type { MasterHonorAuxCategory, MasterHonorAuxDivision, MasterHonorAuxHonor } from "@/components/catalogs/master-honor-rules-editor";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalogs.pages.masterHonors");
  return { title: t("title") };
}

export default async function AdminMasterHonorsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "catalogs-master-honors")) {
    return <CatalogEditorForbidden />;
  }
  const t = await getTranslations("catalogs.pages.masterHonors");
  const raw = await searchParams;

  const page = readPositiveNumberParam(raw, "page") ?? 1;
  const limit = readPositiveNumberParam(raw, "limit") ?? 50;
  const search = readParam(raw, "search") ?? readParam(raw, "name") ?? readParam(raw, "q");
  const status = readStatus(raw);

  let items: Record<string, unknown>[] = [];
  let meta = { page, limit, total: 0, totalPages: 1 };
  let loadFailure: CatalogLoadFailure | null = null;
  let counts = { active: 0, inactive: 0 };
  let honors: MasterHonorAuxHonor[] = [];
  let honorCategories: MasterHonorAuxCategory[] = [];
  let divisions: MasterHonorAuxDivision[] = [];

  try {
    const params: Record<string, string | number | boolean> = { page, limit };
    if (search) params.search = search;
    params.active = status === "active";

    const [payload, honorsResult, categoriesResult, divisionsResult] = await Promise.all([
      listAdminMasterHonors(params),
      listAdminHonorsCatalog().then(
        (rows) => rows,
        () => [] as Awaited<ReturnType<typeof listAdminHonorsCatalog>>,
      ),
      listAdminHonorCategories({ page: 1, limit: 200 }).then(
        (result) => result,
        () => ({ items: [] as Awaited<ReturnType<typeof listAdminHonorCategories>>["items"] }),
      ),
      listAdminDivisions().then(
        (rows) => rows,
        () => [] as Awaited<ReturnType<typeof listAdminDivisions>>,
      ),
    ]);

    items = filterByStatus(extractItems(payload), status);
    ({ items, meta } = paginateLoadedItems(items, payload, page, limit));
    counts = statusCounts(
      status,
      meta.total,
      await otherStatusTotal({ fetchList: listAdminMasterHonors, params, status }),
    );
    honors = honorsResult.map((honor) => ({ honor_id: honor.honor_id, name: honor.name }));
    honorCategories = categoriesResult.items.map((category) => ({
      honor_category_id: category.honor_category_id,
      name: category.name,
    }));
    divisions = divisionsResult.map((division) => ({
      division_id: division.division_id,
      name: division.name,
    }));
  } catch (error) {
    loadFailure = catalogLoadFailure(error);
  }

  const canCreate = canCapability(user, "catalogs-master-honors", "create");
  const canEdit = canCapability(user, "catalogs-master-honors", "update");
  const canDelete = canCapability(user, "catalogs-master-honors", "delete");

  if (loadFailure) {
    return <CatalogLoadError failure={loadFailure} title={t("title")} description={t("description")} />;
  }

  return (
    <div className="space-y-6">
      <PhaseECatalogCrudPage
        title={t("title")}
        description={t("description")}
        entityLabel={t("entityLabel")}
        emptyIcon={<Trophy />}
        includeDescription={false}
        idField="master_honor_id"
        nameField="name"
        items={items}
        meta={meta}
        canCreate={canCreate}
        canEdit={canEdit}
        canDelete={canDelete}
        createAction={createMasterHonorAction}
        updateAction={updateMasterHonorAction}
        deleteAction={deleteMasterHonorAction}
        reactivateAction={reactivateMasterHonorAction}
        slug="master-honors"
        counts={counts}
        pageEditing={{ basePath: "/dashboard/catalogs/master-honors" }}
        masterHonorsConfig={{
          honors,
          honorCategories,
          divisions,
          recalculateAction: recalculateMasterHonorAction,
        }}
      />
    </div>
  );
}
