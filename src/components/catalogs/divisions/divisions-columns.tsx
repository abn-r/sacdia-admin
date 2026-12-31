"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { getStatusColumns, type CatalogStatusColumnsOptions } from "@/components/catalogs/shared/catalog-status-columns";
import type { AdminDivision } from "@/lib/catalogs/divisions/types";

export type DivisionColumnLabels = {
  code: string;
  name: string;
  abbreviation: string;
};

type DivisionColumnsOptions = {
  labels: DivisionColumnLabels;
  statusColumns: CatalogStatusColumnsOptions<AdminDivision>;
};

export function getDivisionColumns({
  labels,
  statusColumns,
}: DivisionColumnsOptions): ColumnDef<AdminDivision>[] {
  return [
    {
      accessorKey: "search",
      accessorFn: (row) => `${row.code} ${row.name} ${row.abbreviation}`.toLowerCase(),
      enableHiding: false,
      header: () => null,
      cell: () => null,
    },
    {
      accessorKey: "code",
      header: () => labels.code,
      cell: ({ row }) => <span className="font-medium">{row.original.code}</span>,
    },
    {
      accessorKey: "name",
      header: () => labels.name,
    },
    {
      accessorKey: "abbreviation",
      header: () => labels.abbreviation,
    },
    ...getStatusColumns(statusColumns),
  ];
}
