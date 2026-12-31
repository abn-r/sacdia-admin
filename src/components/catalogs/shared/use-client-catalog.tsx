"use client";

import * as React from "react";

import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";

import type { CatalogStatusColumnsOptions } from "./catalog-status-columns";
import { useCatalogWords, useStatusT } from "./catalog-i18n";
import { useCatalogStatusFlow, type CatalogStatusResult } from "./use-catalog-status-flow";

type ClientCatalogOptions<T extends { active: boolean }> = {
  /** Panel slug (`countries`): picks the words. */
  slug: string;
  data: T[];
  canEdit: boolean;
  canDelete: boolean;
  nameOf: (row: T) => string;
  idOf: (row: T) => number;
  deactivate: (id: number) => Promise<CatalogStatusResult>;
  reactivate: (id: number) => Promise<CatalogStatusResult>;
  /** Child catalog («Ver módulos»): its slug (for the plural) and the link of one row. */
  kids?: { slug: string; href: (row: T) => string | undefined } | undefined;
  columns: (status: CatalogStatusColumnsOptions<T>) => ColumnDef<T>[];
  sorting: SortingState;
  columnVisibility?: VisibilityState;
  initialFilters?: ColumnFiltersState;
};

/**
 * Table state of a client-side catalog: sorting, filters (the Activos /
 * Inactivos tab is the `active` column filter), pages of 50, the row menu and
 * the deactivate / reactivate flow with its dialogs. The form dialog stays with
 * the page, which opens it through `openCreate` / `openEdit`.
 */
export function useClientCatalog<T extends { active: boolean }>({
  slug,
  data,
  canEdit,
  canDelete,
  nameOf,
  idOf,
  deactivate,
  reactivate,
  kids,
  columns,
  sorting: initialSorting,
  columnVisibility,
  initialFilters,
}: ClientCatalogOptions<T>) {
  const statusT = useStatusT();
  const words = useCatalogWords(slug);
  const kidsWords = useCatalogWords(kids?.slug);

  const [sorting, setSorting] = React.useState<SortingState>(initialSorting);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([
    { id: "active", value: "active" },
    ...(initialFilters ?? []),
  ]);
  const [formOpen, setFormOpen] = React.useState(false);
  const [formMode, setFormMode] = React.useState<"create" | "edit">("create");
  const [selected, setSelected] = React.useState<T | null>(null);

  const openCreate = React.useCallback(() => {
    setSelected(null);
    setFormMode("create");
    setFormOpen(true);
  }, []);
  const openEdit = React.useCallback((row: T) => {
    setSelected(row);
    setFormMode("edit");
    setFormOpen(true);
  }, []);

  const flow = useCatalogStatusFlow<T>({
    words,
    nameOf,
    deactivate: (row) => deactivate(idOf(row)),
    reactivate: (row) => reactivate(idOf(row)),
    viewKidsHref: kids ? (row) => kids.href(row) ?? null : undefined,
    viewKidsLabel: kids ? statusT("viewKids", { kids: kidsWords.many }) : undefined,
  });

  const statusColumns = React.useMemo<CatalogStatusColumnsOptions<T>>(
    () => ({
      actionsLabel: statusT("edit"),
      nameOf,
      canEdit,
      canDelete,
      labels: {
        edit: statusT("edit"),
        viewKids: kids ? statusT("viewKids", { kids: kidsWords.many }) : "",
        deactivate: statusT("deactivate"),
        reactivate: statusT("reactivate"),
      },
      onEdit: openEdit,
      onDeactivate: flow.ask,
      onReactivate: (row) => void flow.reactivate(row),
      kidsHref: kids?.href,
    }),
    [canDelete, canEdit, flow.ask, flow.reactivate, kids, kidsWords.many, nameOf, openEdit, statusT],
  );

  const tableColumns = React.useMemo(() => columns(statusColumns), [columns, statusColumns]);

  const table = useReactTable({
    data,
    columns: tableColumns,
    state: { sorting, columnFilters },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: { pageSize: 50 },
      columnVisibility: { search: false, active: false, ...(columnVisibility ?? {}) },
    },
  });

  return {
    table,
    flow,
    form: { open: formOpen, setOpen: setFormOpen, mode: formMode, selected },
    openCreate,
    openEdit,
    isActive: React.useCallback((row: T) => row.active, []),
  };
}
