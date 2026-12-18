"use client";

import * as React from "react";

import { useTranslations } from "next-intl";

import { getClubTypeColumns } from "@/components/catalogs/club-types/club-types-columns";
import { ClubTypeFormDialog } from "@/components/catalogs/club-types/club-type-form-dialog";
import { ClientCatalogPage } from "@/components/catalogs/shared/client-catalog-page";
import { useClientCatalog } from "@/components/catalogs/shared/use-client-catalog";
import { deleteClubTypeAction, reactivateClubTypeAction } from "@/lib/catalogs/club-types/actions";
import type { AdminClubType } from "@/lib/catalogs/club-types/types";

type ClubTypesPageClientProps = {
  clubTypes: AdminClubType[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

const SORTING = [{ id: "name", desc: false }];
const nameOf = (row: AdminClubType) => row.name;
const idOf = (row: AdminClubType) => row.club_type_id;

export function ClubTypesPageClient({ clubTypes, canCreate, canEdit, canDelete }: ClubTypesPageClientProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");

  const labels = React.useMemo(
    () => ({ name: tFields("name") }),
    [tFields],
  );
  const columns = React.useCallback(
    (statusColumns: Parameters<typeof getClubTypeColumns>[0]["statusColumns"]) =>
      getClubTypeColumns({ labels, statusColumns }),
    [labels],
  );

  const catalog = useClientCatalog<AdminClubType>({
    slug: "club-types",
    data: clubTypes,
    canEdit,
    canDelete,
    nameOf,
    idOf,
    deactivate: deleteClubTypeAction,
    reactivate: reactivateClubTypeAction,
    columns,
    sorting: SORTING,
  });

  return (
    <ClientCatalogPage
      slug="club-types"
      title={t("entities.club-types.title")}
      table={catalog.table}
      data={clubTypes}
      isActive={catalog.isActive}
      canCreate={canCreate}
      canDeactivate={canDelete}
      onCreate={catalog.openCreate}
      onRowOpen={canEdit ? catalog.openEdit : undefined}
    >
      <ClubTypeFormDialog
        open={catalog.form.open}
        onOpenChange={catalog.form.setOpen}
        mode={catalog.form.mode}
        clubType={catalog.form.selected}
      />
      {catalog.flow.dialogs}
    </ClientCatalogPage>
  );
}
