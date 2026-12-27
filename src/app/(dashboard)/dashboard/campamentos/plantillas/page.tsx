import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ApiError } from "@/lib/api/client";
import { listCamporeeEventTemplates } from "@/lib/api/camporee-events";
import {
  extractItems,
  readParam,
  readPositiveNumberParam,
  paginateLoadedItems,
} from "@/lib/phase-e-catalogs/fetch-helpers";
import { requireAdminUser } from "@/lib/auth/session";
import { canWriteCamporee, isCamporeeReadOnly } from "@/lib/camporees/territory";
import { canCapability } from "@/lib/auth/screen-catalog";
import { deleteCamporeeEventTemplateAction } from "@/lib/camporee-events/actions";
import { RefreshButton } from "@/components/shared/refresh-button";
import { EndpointErrorBanner } from "@/components/shared/endpoint-error-banner";
import { EventTemplateListClient } from "@/components/camporee-events/event-template-list-client";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("camporeeEvents.templates");
  return { title: t("listTitle") };
}

export default async function EventTemplatesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireAdminUser();
  const t = await getTranslations("camporeeEvents.templates");
  const raw = await searchParams;

  const page = readPositiveNumberParam(raw, "page") ?? 1;
  const limit = readPositiveNumberParam(raw, "limit") ?? 20;
  const search = readParam(raw, "search") ?? readParam(raw, "q");
  const scopeRaw = readParam(raw, "scope");
  const activeRaw = readParam(raw, "active");

  let items: Record<string, unknown>[] = [];
  let meta = { page, limit, total: 0, totalPages: 1 };
  let loadError: string | null = null;
  let loadErrorState: "missing" | "rate-limited" = "missing";

  try {
    const params: Record<string, string | number | boolean> = { page, limit };
    if (search) params.search = search;
    if (scopeRaw && scopeRaw !== "all") params.scope = scopeRaw;
    if (activeRaw === "true") params.active = true;
    if (activeRaw === "false") params.active = false;

    const payload = await listCamporeeEventTemplates(params);
    items = extractItems(payload);
    ({ items, meta } = paginateLoadedItems(items, payload, page, limit));
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) loadErrorState = "rate-limited";
    loadError = error instanceof ApiError ? error.message : t("loadError");
  }

  const readOnly = isCamporeeReadOnly(user);
  const canCreate = !readOnly && canCapability(user, "campamentos-plantillas", "create");
  const canEdit = !readOnly && canCapability(user, "campamentos-plantillas", "update");
  const canDelete = !readOnly && canCapability(user, "campamentos-plantillas", "delete");

  // A field also sees its union's templates, but only the owner may change them.
  const writableIds = items
    .filter((item) =>
      canWriteCamporee(user, {
        kind: item.scope === "union" ? "union" : "local",
        union_id: item.union_id as number | null | undefined,
        local_field_id: item.local_field_id as number | null | undefined,
      }),
    )
    .map((item) => Number(item.event_template_id));

  return (
    <div className="space-y-6">
      <EventTemplateListClient
        banner={loadError ? <EndpointErrorBanner state={loadErrorState} detail={loadError} action={<RefreshButton />} /> : null}
        items={items}
        meta={meta}
        canCreate={canCreate}
        canEdit={canEdit}
        canDelete={canDelete}
        writableIds={writableIds}
        deleteAction={deleteCamporeeEventTemplateAction}
      />
    </div>
  );
}
