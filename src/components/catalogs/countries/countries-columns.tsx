"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { getStatusColumns, type CatalogStatusColumnsOptions } from "@/components/catalogs/shared/catalog-status-columns";
import type { AdminCountry } from "@/lib/catalogs/countries/types";

export type CountryColumnLabels = {
  name: string;
  abbreviation: string;
};

type CountryColumnsOptions = {
  labels: CountryColumnLabels;
  statusColumns: CatalogStatusColumnsOptions<AdminCountry>;
};

export function getCountryColumns({
  labels,
  statusColumns,
}: CountryColumnsOptions): ColumnDef<AdminCountry>[] {
  return [
    {
      accessorKey: "search",
      accessorFn: (row) => `${row.name} ${row.abbreviation}`.toLowerCase(),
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
      accessorKey: "abbreviation",
      header: () => labels.abbreviation,
    },
    ...getStatusColumns(statusColumns),
  ];
}
