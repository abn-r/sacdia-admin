import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CatalogEditorForbidden } from "@/components/catalogs/catalog-editor-forbidden";
import { CatalogLoadError } from "@/components/catalogs/catalog-load-error";
import { TerritoryPageClient } from "@/components/catalogs/territory/territory-page-client";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { listAdminChurches } from "@/lib/api/admin-churches";
import { listAdminCountries } from "@/lib/api/admin-countries";
import { listAdminDistricts } from "@/lib/api/admin-districts";
import { listAdminDivisions } from "@/lib/api/admin-divisions";
import { listAdminLocalFields } from "@/lib/api/admin-local-fields";
import { listAdminUnions } from "@/lib/api/admin-unions";
import { loadCatalogEditorSession } from "@/lib/auth/catalog-editor-session";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { catalogLoadFailure } from "@/lib/catalogs/load-failure";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalogs.territory");
  return { title: t("title"), description: t("description") };
}

/**
 * «Uniones a iglesias»: unions, local fields, districts and churches as four
 * columns. The page loads every row (inactive ones too, the columns hide them
 * on demand); each verb is checked on the screen of its own level.
 */
export default async function TerritoryPage() {
  const { user, allowed } = await loadCatalogEditorSession();
  if (!allowed) return <CatalogEditorForbidden />;
  if (!canViewScreen(user, "catalogs-unions")) return <PageAccessForbidden />;

  const t = await getTranslations("catalogs.territory");

  let data: [
    Awaited<ReturnType<typeof listAdminUnions>>,
    Awaited<ReturnType<typeof listAdminLocalFields>>,
    Awaited<ReturnType<typeof listAdminDistricts>>,
    Awaited<ReturnType<typeof listAdminChurches>>,
    Awaited<ReturnType<typeof listAdminCountries>>,
    Awaited<ReturnType<typeof listAdminDivisions>>,
  ];
  try {
    data = await Promise.all([
      listAdminUnions(),
      listAdminLocalFields(),
      listAdminDistricts(),
      listAdminChurches(),
      listAdminCountries(),
      listAdminDivisions(),
    ]);
  } catch (error) {
    return <CatalogLoadError failure={catalogLoadFailure(error)} title={t("title")} description={t("description")} />;
  }
  const [unions, localFields, districts, churches, countries, divisions] = data;

  const caps = (screen: string) => ({
    create: canCapability(user, screen, "create"),
    update: canCapability(user, screen, "update"),
    delete: canCapability(user, screen, "delete"),
  });

  return (
    <TerritoryPageClient
      unions={unions}
      localFields={localFields}
      districts={districts}
      churches={churches}
      countries={countries}
      divisions={divisions}
      capabilities={{
        unions: caps("catalogs-unions"),
        localFields: caps("catalogs-local-fields"),
        districts: caps("catalogs-districts"),
        churches: caps("catalogs-churches"),
      }}
    />
  );
}
