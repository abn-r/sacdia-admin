"use client";

import * as React from "react";

import { useTranslations } from "next-intl";

import { getDivisionColumns } from "@/components/catalogs/divisions/divisions-columns";
import { DivisionFormDialog } from "@/components/catalogs/divisions/division-form-dialog";
import { ClientCatalogPage } from "@/components/catalogs/shared/client-catalog-page";
import { useClientCatalog } from "@/components/catalogs/shared/use-client-catalog";
import { deleteDivisionAction, reactivateDivisionAction } from "@/lib/catalogs/divisions/actions";
import type { AdminDivision } from "@/lib/catalogs/divisions/types";

type DivisionsPageClientProps = {
  divisions: AdminDivision[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

const SORTING = [{ id: "name", desc: false }];
const nameOf = (row: AdminDivision) => row.name;
const idOf = (row: AdminDivision) => row.division_id;
const TERRITORY = () => "/dashboard/catalogs/territory";

export function DivisionsPageClient({ divisions, canCreate, canEdit, canDelete }: DivisionsPageClientProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");

  const labels = React.useMemo(
    () => ({ code: tFields("code"), name: tFields("name"), abbreviation: tFields("abbreviation") }),
    [tFields],
  );
  const kids = React.useMemo(() => ({ slug: "unions", href: TERRITORY }), []);
  const columns = React.useCallback(
    (statusColumns: Parameters<typeof getDivisionColumns>[0]["statusColumns"]) =>
      getDivisionColumns({ labels, statusColumns }),
    [labels],
  );

  const catalog = useClientCatalog<AdminDivision>({
    slug: "divisions",
    data: divisions,
    canEdit,
    canDelete,
    nameOf,
    idOf,
    deactivate: deleteDivisionAction,
    reactivate: reactivateDivisionAction,
    kids,
    columns,
    sorting: SORTING,
  });

  return (
    <ClientCatalogPage
      slug="divisions"
      title={t("entities.divisions.title")}
      table={catalog.table}
      data={divisions}
      isActive={catalog.isActive}
      canCreate={canCreate}
      canDeactivate={canDelete}
      onCreate={catalog.openCreate}
      onRowOpen={canEdit ? catalog.openEdit : undefined}
    >
      <DivisionFormDialog
        open={catalog.form.open}
        onOpenChange={catalog.form.setOpen}
        mode={catalog.form.mode}
        division={catalog.form.selected}
      />
      {catalog.flow.dialogs}
    </ClientCatalogPage>
  );
}
