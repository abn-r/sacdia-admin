"use client";

import * as React from "react";

import { useTranslations } from "next-intl";

import { getCountryColumns } from "@/components/catalogs/countries/countries-columns";
import { CountryFormDialog } from "@/components/catalogs/countries/country-form-dialog";
import { ClientCatalogPage } from "@/components/catalogs/shared/client-catalog-page";
import { useClientCatalog } from "@/components/catalogs/shared/use-client-catalog";
import { reactivateCountryAction, deleteCountryAction } from "@/lib/catalogs/countries/actions";
import type { AdminCountry } from "@/lib/catalogs/countries/types";

type CountriesPageClientProps = {
  countries: AdminCountry[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

const SORTING = [{ id: "name", desc: false }];
const nameOf = (country: AdminCountry) => country.name;
const idOf = (country: AdminCountry) => country.country_id;
const TERRITORY = () => "/dashboard/catalogs/territory";

export function CountriesPageClient({ countries, canCreate, canEdit, canDelete }: CountriesPageClientProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");

  const labels = React.useMemo(
    () => ({ name: tFields("name"), abbreviation: tFields("abbreviation") }),
    [tFields],
  );
  const kids = React.useMemo(() => ({ slug: "unions", href: TERRITORY }), []);
  const columns = React.useCallback(
    (statusColumns: Parameters<typeof getCountryColumns>[0]["statusColumns"]) =>
      getCountryColumns({ labels, statusColumns }),
    [labels],
  );

  const catalog = useClientCatalog<AdminCountry>({
    slug: "countries",
    data: countries,
    canEdit,
    canDelete,
    nameOf,
    idOf,
    deactivate: deleteCountryAction,
    reactivate: reactivateCountryAction,
    kids,
    columns,
    sorting: SORTING,
  });

  return (
    <ClientCatalogPage
      slug="countries"
      title={t("entities.countries.title")}
      table={catalog.table}
      data={countries}
      isActive={catalog.isActive}
      canCreate={canCreate}
      canDeactivate={canDelete}
      onCreate={catalog.openCreate}
      onRowOpen={canEdit ? catalog.openEdit : undefined}
    >
      <CountryFormDialog
        open={catalog.form.open}
        onOpenChange={catalog.form.setOpen}
        mode={catalog.form.mode}
        country={catalog.form.selected}
      />
      {catalog.flow.dialogs}
    </ClientCatalogPage>
  );
}
