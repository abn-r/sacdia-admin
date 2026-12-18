import type { Metadata } from "next";
import { Layers } from "lucide-react";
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
import {
  listAdminClassSections,
  listAdminClassModules,
  listAdminClasses,
} from "@/lib/api/phase-e-catalogs";
import { listAdminClubTypes } from "@/lib/api/admin-club-types";
import {
  sortClassSectionModulesForDisplay,
  sortClassSectionsByClubTypeClassModuleAndName,
  sortClubTypesForDisplay,
} from "@/lib/catalogs/club-ideals/sort";
import { extractItems, readParam, readPositiveNumberParam, paginateLoadedItems } from "@/lib/phase-e-catalogs/fetch-helpers";
import { filterByStatus, otherStatusTotal, readStatus, statusCounts } from "@/lib/phase-e-catalogs/status-counts";
import { CatalogEditorForbidden } from "@/components/catalogs/catalog-editor-forbidden";
import { CatalogLoadError } from "@/components/catalogs/catalog-load-error";
import { catalogLoadFailure, type CatalogLoadFailure } from "@/lib/catalogs/load-failure";
import { loadCatalogEditorSession } from "@/lib/auth/catalog-editor-session";
import { canCapability } from "@/lib/auth/screen-catalog";
import {
  createClassSectionAction,
  updateClassSectionAction,
  deleteClassSectionAction,
  reactivateClassSectionAction,
} from "@/lib/phase-e-catalogs/actions";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function readNumericId(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalogs.pages.classSections");
  return { title: t("title") };
}

export default async function AdminClassSectionsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getTranslations("catalogs.pages.classSections");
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
  const classId = readPositiveNumberParam(raw, "class_id");
  const moduleId = readPositiveNumberParam(raw, "module_id");

  let items: Record<string, unknown>[] = [];
  let meta = { page, limit, total: 0, totalPages: 1 };
  let loadFailure: CatalogLoadFailure | null = null;
  let counts = { active: 0, inactive: 0 };
  let classSectionModuleOptions: Array<{
    module_id: number;
    name: string;
    class_id: number;
    class_name: string;
    club_type_id: number;
  }> = [];
  let clubTypes: Array<{ club_type_id: number; name: string }> = [];

  try {
    const params: Record<string, string | number | boolean> = { page, limit };
    if (search) params.search = search;
    params.active = status === "active";

    const [payload, modules, classes, types] = await Promise.all([
      listAdminClassSections(params),
      listAdminClassModules().catch(() => []),
      listAdminClasses().catch(() => []),
      listAdminClubTypes().catch(() => []),
    ]);

    const classItems = extractItems(classes);
    const classMetaById = new Map(
      classItems
        .map((item) => {
          const class_id = readNumericId(item.class_id);
          const club_type_id = readNumericId(item.club_type_id);
          const name = typeof item.name === "string" ? item.name : "";
          if (!class_id || !club_type_id || !name) return null;
          return [class_id, { class_id, name, club_type_id }] as const;
        })
        .filter((entry): entry is readonly [number, { class_id: number; name: string; club_type_id: number }] => entry !== null),
    );

    classSectionModuleOptions = sortClassSectionModulesForDisplay(
      extractItems(modules)
        .map((item) => {
          const module_id = readNumericId(item.module_id);
          const class_id = readNumericId(item.class_id);
          const name = typeof item.name === "string" ? item.name : "";
          const parentClass = class_id ? classMetaById.get(class_id) : undefined;
          if (!module_id || !parentClass || !name) return null;
          return {
            module_id,
            name,
            class_id: parentClass.class_id,
            class_name: parentClass.name,
            club_type_id: parentClass.club_type_id,
          };
        })
        .filter(
          (
            item,
          ): item is {
            module_id: number;
            name: string;
            class_id: number;
            class_name: string;
            club_type_id: number;
          } => item !== null,
        ),
      types,
    );

    const moduleMetaById = new Map(
      classSectionModuleOptions.map((moduleOption) => [moduleOption.module_id, moduleOption]),
    );

    const withParent = (rows: Record<string, unknown>[]) =>
      rows.map((item) => {
      const parentModuleId = readNumericId(item.module_id);
      const parent = parentModuleId ? moduleMetaById.get(parentModuleId) : undefined;
      if (!parent) return item;
      return {
        ...item,
        module_name: parent.name,
        class_id: parent.class_id,
        class_name: parent.class_name,
        club_type_id: parent.club_type_id,
      };
    });

    const byFilters = (rows: Record<string, unknown>[]) => {
      let result = withParent(rows);
      if (clubTypeId) {
        result = result.filter((item) => readNumericId(item.club_type_id) === clubTypeId);
      }
      if (classId) {
        result = result.filter((item) => readNumericId(item.class_id) === classId);
      }
      if (moduleId) {
        result = result.filter((item) => readNumericId(item.module_id) === moduleId);
      }
      return result;
    };
    items = byFilters(filterByStatus(extractItems(payload), status));

    items = sortClassSectionsByClubTypeClassModuleAndName(items, classSectionModuleOptions, types);
    ({ items, meta } = paginateLoadedItems(items, payload, page, limit));
    counts = statusCounts(
      status,
      meta.total,
      await otherStatusTotal({ fetchList: listAdminClassSections, params, status, filter: byFilters }),
    );
    clubTypes = sortClubTypesForDisplay(types).map((type) => ({
      club_type_id: type.club_type_id,
      name: type.name,
    }));
  } catch (error) {
    loadFailure = catalogLoadFailure(error);
  }

  const canCreate = canCapability(user, "catalogs-class-sections", "create");
  const canEdit = canCapability(user, "catalogs-class-sections", "update");
  const canDelete = canCapability(user, "catalogs-class-sections", "delete");

  if (loadFailure) {
    return <CatalogLoadError failure={loadFailure} title={t("title")} description={t("description")} />;
  }

  return (
    <div className="space-y-6">
      <PhaseECatalogCrudPage
        title={t("title")}
        description={t("description")}
        entityLabel={t("entityLabel")}
        emptyIcon={<Layers />}
        includeDescription={true}
        idField="section_id"
        nameField="name"
        items={items}
        meta={meta}
        canCreate={canCreate}
        canEdit={canEdit}
        canDelete={canDelete}
        createAction={createClassSectionAction}
        updateAction={updateClassSectionAction}
        deleteAction={deleteClassSectionAction}
        reactivateAction={reactivateClassSectionAction}
        slug="class-sections"
        counts={counts}
        classClubTypeOptions={clubTypes}
        classSectionModuleOptions={classSectionModuleOptions}
      />
    </div>
  );
}
