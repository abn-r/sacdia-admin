"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { getStatusColumns, type CatalogStatusColumnsOptions } from "@/components/catalogs/shared/catalog-status-columns";
import type { AdminClubType } from "@/lib/catalogs/club-types/types";

export type ClubTypeColumnLabels = {
  name: string;
};

type ClubTypeColumnsOptions = {
  labels: ClubTypeColumnLabels;
  statusColumns: CatalogStatusColumnsOptions<AdminClubType>;
};

export function getClubTypeColumns({
  labels,
  statusColumns,
}: ClubTypeColumnsOptions): ColumnDef<AdminClubType>[] {
  return [
    {
      accessorKey: "search",
      accessorFn: (row) => row.name.toLowerCase(),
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
    ...getStatusColumns(statusColumns),
  ];
}
