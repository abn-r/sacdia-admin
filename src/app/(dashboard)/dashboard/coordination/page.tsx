import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CoordinationScreen } from "@/components/coordination/coordination-screen";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { resolveAdminTerritoryScope } from "@/lib/auth/territory-scope";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("coordination.page");
  return { title: t("title") };
}

/**
 * Coordinación V2 «Cobertura por zona». The screen reads the coverage API in
 * the client (`GET /admin/coordination/coverage` and
 * `…/local-fields/:lf/coverage`) and writes with `coordination.manage`; the
 * API's `can_manage` per field narrows it further.
 */
export default async function CoordinationAdminPage() {
  const user = await requireAdminUser();
  const t = await getTranslations("coordination.page");

  if (!canViewScreen(user, "coordination")) {
    return <PageAccessForbidden title={t("title")} />;
  }

  return (
    <CoordinationScreen
      territoryScope={resolveAdminTerritoryScope(user)}
      canManage={canCapability(user, "coordination", "manage")}
      canOpenUsers={canViewScreen(user, "users")}
    />
  );
}
