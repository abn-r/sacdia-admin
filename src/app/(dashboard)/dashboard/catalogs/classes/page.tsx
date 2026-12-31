import type { Metadata } from "next";
import { GraduationCap } from "lucide-react";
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
import { listAdminClasses } from "@/lib/api/phase-e-catalogs";
import { listEcclesiasticalYears } from "@/lib/api/catalogs";
import { listAdminClubTypes } from "@/lib/api/admin-club-types";
import { sortClassesByClubTypeAndName, sortClubTypesForDisplay } from "@/lib/catalogs/club-ideals/sort";
import { extractItems, readParam, readPositiveNumberParam, paginateLoadedItems } from "@/lib/phase-e-catalogs/fetch-helpers";
import { filterByStatus, otherStatusTotal, readStatus, statusCounts } from "@/lib/phase-e-catalogs/status-counts";
import { CatalogEditorForbidden } from "@/components/catalogs/catalog-editor-forbidden";
import { CatalogLoadError } from "@/components/catalogs/catalog-load-error";
import { catalogLoadFailure, type CatalogLoadFailure } from "@/lib/catalogs/load-failure";
import { loadCatalogEditorSession } from "@/lib/auth/catalog-editor-session";
import { canCapability } from "@/lib/auth/screen-catalog";
import {
  createClassAction,
  updateClassAction,
  deleteClassAction,
  reactivateClassAction,
} from "@/lib/phase-e-catalogs/actions";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalogs.pages.classes");
  return { title: t("title") };
}

export default async function AdminClassesPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("catalogs.pages.classes");
  const { user, allowed } = await loadCatalogEditorSession();
  if (!allowed) {
    return <CatalogEditorForbidden />;
  }
  const raw = await searchParams;

  const page = readPositiveNumberParam(raw, "page") ?? 1;
  const limit = readPositiveNumberParam(raw, "limit") ?? 50;
  const search = readParam(raw, "search") ?? readParam(raw, "name") ?? readParam(raw, "q");
  const status = readStatus(raw);
  const clubTypeId = readPositiveNumberParam(raw, "club_type_id");

  let items: Record<string, unknown>[] = [];
  let meta = { page, limit, total: 0, totalPages: 1 };
  let loadFailure: CatalogLoadFailure | null = null;
  let counts = { active: 0, inactive: 0 };
  let ecclesiasticalYears: Array<{ ecclesiastical_year_id: number; name: string }> = [];
  let clubTypes: Array<{ club_type_id: number; name: string }> = [];

  try {
    const params: Record<string, string | number | boolean> = { page, limit };
    if (search) params.search = search;
    params.active = status === "active";

    const [payload, years, types] = await Promise.all([
      listAdminClasses(params),
      listEcclesiasticalYears().catch(() => []),
      listAdminClubTypes().catch(() => []),
    ]);
    const byClubType = (rows: Record<string, unknown>[]) =>
      clubTypeId
        ? rows.filter((item) => {
            const rawId = item.club_type_id;
            const parsed = typeof rawId === "number" ? rawId : Number(rawId);
            return Number.isFinite(parsed) && parsed === clubTypeId;
          })
        : rows;
    items = byClubType(filterByStatus(extractItems(payload), status));
    items = sortClassesByClubTypeAndName(items, types);
    ({ items, meta } = paginateLoadedItems(items, payload, page, limit));
    counts = statusCounts(
      status,
      meta.total,
      await otherStatusTotal({ fetchList: listAdminClasses, params, status, filter: byClubType }),
    );
    ecclesiasticalYears = years.map((year) => ({
      ecclesiastical_year_id: year.ecclesiastical_year_id,
      name: year.name,
    }));
    clubTypes = sortClubTypesForDisplay(types).map((type) => ({
      club_type_id: type.club_type_id,
      name: type.name,
    }));
  } catch (error) {
    loadFailure = catalogLoadFailure(error);
  }

  const canCreate = canCapability(user, "catalogs-classes", "create");
  const canEdit = canCapability(user, "catalogs-classes", "update");
  const canDelete = canCapability(user, "catalogs-classes", "delete");

  if (loadFailure) {
    return <CatalogLoadError failure={loadFailure} title={t("title")} description={t("description")} />;
  }

  return (
    <div className="space-y-6">
      <PhaseECatalogCrudPage
        title={t("title")}
        description={t("description")}
        entityLabel={t("entityLabel")}
        emptyIcon={<GraduationCap />}
        includeDescription={true}
        idField="class_id"
        nameField="name"
        items={items}
        meta={meta}
        canCreate={canCreate}
        canEdit={canEdit}
        canDelete={canDelete}
        createAction={createClassAction}
        updateAction={updateClassAction}
        deleteAction={deleteClassAction}
        reactivateAction={reactivateClassAction}
        slug="classes"
        counts={counts}
        kidsLink={{ slug: "class-modules", hrefTemplate: "/dashboard/catalogs/class-modules?class_id={id}" }}
        classConfigYearOptions={ecclesiasticalYears}
        classClubTypeOptions={clubTypes}
        detailPathPrefix="/dashboard/catalogs/classes"
      />
    </div>
  );
}
