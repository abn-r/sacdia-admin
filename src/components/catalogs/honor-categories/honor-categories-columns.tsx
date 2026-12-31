"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { getStatusColumns, type CatalogStatusColumnsOptions } from "@/components/catalogs/shared/catalog-status-columns";
import type { AdminHonorCategoryRow } from "@/lib/catalogs/honor-categories/types";

export type HonorCategoryColumnLabels = {
  name: string;
  description: string;
  honorsCount: string;
};

type HonorCategoryColumnsOptions = {
  labels: HonorCategoryColumnLabels;
  statusColumns: CatalogStatusColumnsOptions<AdminHonorCategoryRow>;
};

export function getHonorCategoryColumns({
  labels,
  statusColumns,
}: HonorCategoryColumnsOptions): ColumnDef<AdminHonorCategoryRow>[] {
  return [
    {
      accessorKey: "search",
      accessorFn: (row) => `${row.name} ${row.description ?? ""}`.toLowerCase(),
      enableHiding: false,
      filterFn: "includesString",
      header: () => null,
      cell: () => null,
    },
    {
      accessorKey: "name",
      header: () => labels.name,
      meta: { className: "max-w-[280px] whitespace-normal" },
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: "description",
      header: () => labels.description,
      meta: { className: "min-w-[200px] max-w-[420px] whitespace-normal" },
      cell: ({ row }) => (
        <span className="line-clamp-2 text-muted-foreground text-sm">
          {row.original.description ?? "—"}
        </span>
      ),
    },
    {
      accessorKey: "honors_count",
      header: () => labels.honorsCount,
      meta: { className: "text-right tabular-nums" },
      cell: ({ row }) => row.original.honors_count,
    },
    ...getStatusColumns(statusColumns),
  ];
}
