"use client";

import type { ColumnDef } from "@tanstack/react-table";

import { RowActions } from "@/components/shared/row-actions";

import { catalogRowActions } from "./catalog-row-actions";

export type CatalogStatusColumnsOptions<T extends { active: boolean }> = {
  /** Screen-reader name of the actions column. */
  actionsLabel: string;
  nameOf: (row: T) => string;
  canEdit: boolean;
  /** The delete capability: «Desactivar…» and «Reactivar» only show with it. */
  canDelete: boolean;
  labels: { edit: string; viewKids: string; deactivate: string; reactivate: string };
  onEdit: (row: T) => void;
  onDeactivate: (row: T) => void;
  onReactivate: (row: T) => void;
  /** Link to the child catalog or territory page, when the catalog has one. */
  kidsHref?: ((row: T) => string | undefined) | undefined;
};

/**
 * The two columns every client-side catalog table ends with: the hidden
 * `active` column that carries the Activos / Inactivos tab as a filter, and
 * the row menu. Inactive rows are read-only for whoever cannot reactivate.
 */
export function getStatusColumns<T extends { active: boolean }>({
  actionsLabel,
  nameOf,
  canEdit,
  canDelete,
  labels,
  onEdit,
  onDeactivate,
  onReactivate,
  kidsHref,
}: CatalogStatusColumnsOptions<T>): ColumnDef<T>[] {
  return [
    {
      accessorKey: "active",
      header: () => null,
      cell: () => null,
      enableHiding: true,
      filterFn: (row, _columnId, filterValue) => {
        if (!filterValue || filterValue === "all") return true;
        if (filterValue === "active") return row.original.active;
        if (filterValue === "inactive") return !row.original.active;
        return true;
      },
    },
    {
      id: "actions",
      header: () => <span className="sr-only">{actionsLabel}</span>,
      cell: ({ row }) => {
        const item = row.original;
        return (
          <RowActions
            label={nameOf(item)}
            actions={catalogRowActions({
              inactive: !item.active,
              canEdit: canEdit && (item.active || canDelete),
              canDelete,
              labels,
              onEdit: () => onEdit(item),
              // Inactive rows are read-only for whoever cannot reactivate: no actions at all.
              kidsHref: item.active || canDelete ? kidsHref?.(item) : undefined,
              onDeactivate: () => onDeactivate(item),
              onReactivate: () => onReactivate(item),
            })}
          />
        );
      },
    },
  ];
}
