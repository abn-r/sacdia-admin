import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { PageHeader } from "@/components/shared/page-header";
import { CamporeesList } from "@/components/camporees/camporees-list";
import { apiRequest } from "@/lib/api/client";
import type { Camporee, UnionCamporee } from "@/lib/api/camporees";
import { errorStateFromError } from "@/lib/api/error-state";
import { camporeeScreenId, canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { todayInDisplayZone } from "@/lib/format-locale";
import {
  toLocalListRow,
  toUnionListRow,
  type CamporeeHubRow,
  type CamporeeListRow,
  type CamporeeScopeFilter,
} from "@/lib/camporees/list";
import { extractList } from "@/lib/camporees/normalize";
import type { CamporeeKind } from "@/lib/camporees/normalize";
import { canWriteCamporee, creatableCamporeeKinds } from "@/lib/camporees/territory";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** One request per kind; the list merges and filters on the client. */
const FETCH_LIMIT = 100;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("camporees.pages.list");
  return { title: t("title") };
}

async function loadKind(kind: CamporeeKind) {
  const path = kind === "union" ? "/camporees/union" : "/camporees";
  try {
    const payload = await apiRequest<unknown>(path, { params: { page: 1, limit: FETCH_LIMIT } });
    return { ok: true as const, items: extractList<Camporee | UnionCamporee>(payload) };
  } catch (error) {
    return { ok: false as const, failure: errorStateFromError(error) };
  }
}

export default async function CamporeesPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdminUser();
  const tl = await getTranslations("camporees.pages.list");

  const canLocal = canViewScreen(user, camporeeScreenId("local"));
  const canUnion = canViewScreen(user, camporeeScreenId("union"));
  if (!canLocal && !canUnion) return <PageAccessForbidden title={tl("title")} />;

  const sp = await searchParams;
  const scopeParam = sp.scope ?? sp.tab;
  const initialScope: CamporeeScopeFilter =
    scopeParam === "union" && canUnion ? "union" : scopeParam === "local" && canLocal ? "local" : "all";

  const today = todayInDisplayZone();
  const [local, union] = await Promise.all([
    canLocal ? loadKind("local") : Promise.resolve(null),
    canUnion ? loadKind("union") : Promise.resolve(null),
  ]);

  const plain: CamporeeListRow[] = [
    ...(local?.ok ? local.items.map((row) => toLocalListRow(row as Camporee, today)) : []),
    ...(union?.ok ? union.items.map((row) => toUnionListRow(row as UnionCamporee, today)) : []),
  ];

  const rows: CamporeeHubRow[] = plain.map((row) => {
    const screen = camporeeScreenId(row.kind);
    const writes = canWriteCamporee(user, {
      kind: row.kind,
      local_field_id: row.localFieldId,
      union_id: row.unionId,
    });
    return {
      ...row,
      writes,
      canEdit: writes && canCapability(user, screen, "update"),
      canDelete: writes && canCapability(user, screen, "delete"),
    };
  });

  const failed = [local, union].filter((r) => r !== null && !r.ok);
  const attempted = [local, union].filter((r) => r !== null);
  const allFailed = attempted.length > 0 && failed.length === attempted.length;
  const firstFailure = allFailed && local && !local.ok ? local.failure : union && !union.ok ? union.failure : null;
  const partialFailure: CamporeeKind | null =
    !allFailed && failed.length > 0 ? (local && !local.ok ? "local" : "union") : null;

  const creatableKinds = creatableCamporeeKinds(user).filter(
    (kind) =>
      (kind === "union" ? canUnion : canLocal) && canCapability(user, camporeeScreenId(kind), "create"),
  );

  return (
    <div className="space-y-6">
      <PageHeader title={tl("title")} />
      <CamporeesList
        rows={rows}
        failure={firstFailure}
        partialFailure={partialFailure}
        creatableKinds={creatableKinds}
        initialScope={initialScope}
      />
    </div>
  );
}
