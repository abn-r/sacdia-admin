"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { getStatusColumns, type CatalogStatusColumnsOptions } from "@/components/catalogs/shared/catalog-status-columns";
import { CatalogThumbnail } from "@/components/shared/catalog-thumbnail";
import type { AdminHonorRow } from "@/lib/catalogs/honors/types";

export type HonorColumnLabels = {
  name: string;
  category: string;
  clubType: string;
  skillLevel: string;
  formatSkillLevel: (level: number) => string;
};

type HonorColumnsOptions = {
  labels: HonorColumnLabels;
  statusColumns: CatalogStatusColumnsOptions<AdminHonorRow>;
};

export function getHonorColumns({
  labels,
  statusColumns,
}: HonorColumnsOptions): ColumnDef<AdminHonorRow>[] {
  return [
    {
      accessorKey: "search",
      accessorFn: (row) =>
        `${row.name} ${row.description ?? ""} ${row.honor_category_name} ${row.club_type_name}`.toLowerCase(),
      enableHiding: false,
      filterFn: "includesString",
      header: () => null,
      cell: () => null,
    },
    {
      accessorKey: "honors_category_id",
      filterFn: (row, _columnId, filterValue) =>
        !filterValue || filterValue === "all" || String(row.original.honors_category_id) === filterValue,
      header: () => null,
      cell: () => null,
    },
    {
      accessorKey: "name",
      header: () => labels.name,
      meta: { className: "min-w-[220px] max-w-[320px] whitespace-normal" },
      cell: ({ row }) => {
        const honor = row.original;

        return (
          <div className="flex items-center gap-3">
            <CatalogThumbnail src={honor.honor_image} size={40} />
            <span className="font-medium">{honor.name}</span>
          </div>
        );
      },
    },
    {
      accessorKey: "honor_category_name",
      header: () => labels.category,
      cell: ({ row }) => (
        <span>{row.original.honor_category_name || "—"}</span>
      ),
    },
    {
      accessorKey: "club_type_name",
      header: () => labels.clubType,
      meta: { className: "hidden xl:table-cell" },
    },
    {
      accessorKey: "skill_level",
      header: () => labels.skillLevel,
      meta: { className: "hidden xl:table-cell" },
      cell: ({ row }) => {
        const level = row.original.skill_level;
        if (level == null) return "—";
        return labels.formatSkillLevel(level);
      },
    },
    ...getStatusColumns(statusColumns),
  ];
}
