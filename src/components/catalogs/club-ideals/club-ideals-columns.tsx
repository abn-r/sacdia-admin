"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { getStatusColumns, type CatalogStatusColumnsOptions } from "@/components/catalogs/shared/catalog-status-columns";
import type { AdminClubIdealRow } from "@/lib/catalogs/club-ideals/types";
import type { AdminClubType } from "@/lib/catalogs/club-types/types";
import { getClubTypeSortIndex } from "@/lib/catalogs/club-ideals/sort";

export type ClubIdealColumnLabels = {
  name: string;
  clubType: string;
  idealOrder: string;
};

type ClubIdealColumnsOptions = {
  labels: ClubIdealColumnLabels;
  clubTypes: AdminClubType[];
  statusColumns: CatalogStatusColumnsOptions<AdminClubIdealRow>;
};

export function getClubIdealColumns({
  labels,
  clubTypes,
  statusColumns,
}: ClubIdealColumnsOptions): ColumnDef<AdminClubIdealRow>[] {
  return [
    {
      accessorKey: "search",
      accessorFn: (row) =>
        `${row.name} ${row.club_type_name} ${row.ideal ?? ""}`.toLowerCase(),
      enableHiding: false,
      filterFn: "includesString",
      header: () => null,
      cell: () => null,
    },
    {
      accessorKey: "name",
      header: () => labels.name,
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: "club_type_id",
      enableHiding: false,
      sortingFn: (rowA, rowB) =>
        getClubTypeSortIndex(
          rowA.original.club_type_id,
          rowA.original.club_type_name,
          clubTypes,
        ) -
        getClubTypeSortIndex(
          rowB.original.club_type_id,
          rowB.original.club_type_name,
          clubTypes,
        ),
      filterFn: (row, _columnId, filterValue) => {
        if (!filterValue || filterValue === "all") return true;
        return String(row.original.club_type_id) === filterValue;
      },
      header: () => null,
      cell: () => null,
    },
    {
      accessorKey: "club_type_name",
      header: () => labels.clubType,
    },
    {
      accessorKey: "ideal_order",
      header: () => labels.idealOrder,
      meta: { className: "text-right tabular-nums" },
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.ideal_order}</span>
      ),
    },
    ...getStatusColumns(statusColumns),
  ];
}
