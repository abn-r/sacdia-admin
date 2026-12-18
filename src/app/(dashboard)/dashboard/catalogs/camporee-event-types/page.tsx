import type { Metadata } from "next";
import { Flag } from "lucide-react";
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
  },
);
import { listAdminCamporeeEventTypes } from "@/lib/api/generic-catalogs-i18n";
import {
  extractItems,
  readParam,
  readPositiveNumberParam,
  paginateLoadedItems,
} from "@/lib/phase-e-catalogs/fetch-helpers";
import { filterByStatus, otherStatusTotal, readStatus, statusCounts } from "@/lib/phase-e-catalogs/status-counts";
import { CatalogEditorForbidden } from "@/components/catalogs/catalog-editor-forbidden";
import { CatalogLoadError } from "@/components/catalogs/catalog-load-error";
import { catalogLoadFailure, type CatalogLoadFailure } from "@/lib/catalogs/load-failure";
import { loadCatalogEditorSession } from "@/lib/auth/catalog-editor-session";
import { canCapability } from "@/lib/auth/screen-catalog";
import {
  createCamporeeEventTypeAction,
  updateCamporeeEventTypeAction,
  deleteCamporeeEventTypeAction,
  reactivateCamporeeEventTypeAction,
} from "@/lib/generic-catalogs-i18n/actions";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalogs.pages.camporeeEventTypes");
  return { title: t("title") };
}

export default async function CamporeeEventTypesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { user, allowed } = await loadCatalogEditorSession();
  if (!allowed) {
    return <CatalogEditorForbidden />;
  }
  const t = await getTranslations("catalogs.pages.camporeeEventTypes");
  const raw = await searchParams;

  const page = readPositiveNumberParam(raw, "page") ?? 1;
  const limit = readPositiveNumberParam(raw, "limit") ?? 50;
  const search = readParam(raw, "search") ?? readParam(raw, "name") ?? readParam(raw, "q");
  const status = readStatus(raw);

  let items: Record<string, unknown>[] = [];
  let meta = { page, limit, total: 0, totalPages: 1 };
  let loadFailure: CatalogLoadFailure | null = null;
  let counts = { active: 0, inactive: 0 };

  try {
    const params: Record<string, string | number | boolean> = { page, limit };
    if (search) params.search = search;
    params.active = status === "active";

    const payload = await listAdminCamporeeEventTypes(params);
    items = filterByStatus(extractItems(payload), status);
    ({ items, meta } = paginateLoadedItems(items, payload, page, limit));
    counts = statusCounts(
      status,
      meta.total,
      await otherStatusTotal({ fetchList: listAdminCamporeeEventTypes, params, status }),
    );
  } catch (error) {
    loadFailure = catalogLoadFailure(error);
  }

  // camporee_event_types:* + admin role (admin-camporee-event-types.controller.ts);
  // the API does not accept catalogs:* here.
  const canCreate = canCapability(user, "catalogs-camporee-event-types", "create");
  const canEdit = canCapability(user, "catalogs-camporee-event-types", "update");
  const canDelete = canCapability(user, "catalogs-camporee-event-types", "delete");

  if (loadFailure) {
    return <CatalogLoadError failure={loadFailure} title={t("title")} description={t("description")} />;
  }

  return (
    <div className="space-y-6">
      <PhaseECatalogCrudPage
        title={t("title")}
        description={t("description")}
        entityLabel={t("entityLabel")}
        emptyIcon={<Flag />}
        includeDescription={true}
        idField="event_type_id"
        nameField="name"
        items={items}
        meta={meta}
        canCreate={canCreate}
        canEdit={canEdit}
        canDelete={canDelete}
        createAction={createCamporeeEventTypeAction}
        updateAction={updateCamporeeEventTypeAction}
        deleteAction={deleteCamporeeEventTypeAction}
        reactivateAction={reactivateCamporeeEventTypeAction}
        slug="camporee-event-types"
        counts={counts}
      />
    </div>
  );
}
