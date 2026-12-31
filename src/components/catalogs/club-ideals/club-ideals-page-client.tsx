"use client";

import * as React from "react";

import { useTranslations } from "next-intl";

import { ClubIdealFormDialog } from "@/components/catalogs/club-ideals/club-ideal-form-dialog";
import { getClubIdealColumns } from "@/components/catalogs/club-ideals/club-ideals-columns";
import { ClientCatalogPage } from "@/components/catalogs/shared/client-catalog-page";
import { useClientCatalog } from "@/components/catalogs/shared/use-client-catalog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { deleteClubIdealAction, reactivateClubIdealAction } from "@/lib/catalogs/club-ideals/actions";
import { sortClubTypesForDisplay } from "@/lib/catalogs/club-ideals/sort";
import type { AdminClubIdealRow } from "@/lib/catalogs/club-ideals/types";
import type { AdminClubType } from "@/lib/catalogs/club-types/types";

type ClubIdealsPageClientProps = {
  clubIdeals: AdminClubIdealRow[];
  clubTypes: AdminClubType[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

const SORTING = [
  { id: "club_type_id", desc: false },
  { id: "ideal_order", desc: false },
];
const VISIBILITY = { club_type_id: false };
const nameOf = (row: AdminClubIdealRow) => row.name;
const idOf = (row: AdminClubIdealRow) => row.club_ideal_id;

export function ClubIdealsPageClient({
  clubIdeals,
  clubTypes,
  canCreate,
  canEdit,
  canDelete,
}: ClubIdealsPageClientProps) {
  const t = useTranslations("catalogs");
  const tFields = useTranslations("catalogs.fields");

  const orderedClubTypes = React.useMemo(() => sortClubTypesForDisplay(clubTypes), [clubTypes]);
  const labels = React.useMemo(
    () => ({
      name: tFields("name"),
      clubType: tFields("club_type"),
      idealOrder: tFields("ideal_order"),
    }),
    [tFields],
  );
  const columns = React.useCallback(
    (statusColumns: Parameters<typeof getClubIdealColumns>[0]["statusColumns"]) =>
      getClubIdealColumns({ labels, clubTypes: orderedClubTypes, statusColumns }),
    [labels, orderedClubTypes],
  );

  const catalog = useClientCatalog<AdminClubIdealRow>({
    slug: "club-ideals",
    data: clubIdeals,
    canEdit,
    canDelete,
    nameOf,
    idOf,
    deactivate: deleteClubIdealAction,
    reactivate: reactivateClubIdealAction,
    columns,
    sorting: SORTING,
    columnVisibility: VISIBILITY,
  });

  const clubTypeColumn = catalog.table.getColumn("club_type_id");
  const clubTypeFilter = (clubTypeColumn?.getFilterValue() as string | undefined) ?? "all";
  const inScope = React.useCallback(
    (row: AdminClubIdealRow) => clubTypeFilter === "all" || String(row.club_type_id) === clubTypeFilter,
    [clubTypeFilter],
  );

  return (
    <ClientCatalogPage
      slug="club-ideals"
      title={t("entities.club-ideals.title")}
      table={catalog.table}
      data={clubIdeals}
      isActive={catalog.isActive}
      inScope={inScope}
      canCreate={canCreate}
      canDeactivate={canDelete}
      onCreate={catalog.openCreate}
      createDisabled={clubTypes.length === 0}
      onRowOpen={canEdit ? catalog.openEdit : undefined}
      toolbar={
        <Select
          value={clubTypeFilter}
          onValueChange={(value) => {
            clubTypeColumn?.setFilterValue(value);
            catalog.table.setPageIndex(0);
          }}
        >
          <SelectTrigger className="w-full sm:w-52" aria-label={tFields("club_type")}>
            <SelectValue placeholder={tFields("club_type")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filterBar.clubTypeAll")}</SelectItem>
            {orderedClubTypes.map((clubType) => (
              <SelectItem key={clubType.club_type_id} value={String(clubType.club_type_id)}>
                {clubType.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      <ClubIdealFormDialog
        open={catalog.form.open}
        onOpenChange={catalog.form.setOpen}
        mode={catalog.form.mode}
        clubIdeal={catalog.form.selected}
        clubTypes={clubTypes}
      />
      {catalog.flow.dialogs}
    </ClientCatalogPage>
  );
}
