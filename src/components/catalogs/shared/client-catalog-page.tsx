"use client";

import * as React from "react";

import type { Table as TanstackTable } from "@tanstack/react-table";
import { Plus, Search } from "lucide-react";

import { CatalogPageHeader } from "@/components/catalogs/catalog-page-header";
import { CatalogTableView } from "@/components/catalogs/catalog-table-view";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";

import { useCatalogWords, useStatusT } from "./catalog-i18n";
import { CatalogEmpty } from "./catalog-states";
import { CatalogStatusTabs, type CatalogStatus } from "./catalog-status-tabs";
import { useCatalogFinding } from "./use-catalog-finding";

export type ClientCatalogPageProps<TData> = {
  /** Panel slug (`countries`): picks the words and the empty states. */
  slug: string;
  title: string;
  table: TanstackTable<TData>;
  /** Every row the page loaded (not only the visible ones): the tab numbers count them. */
  data: TData[];
  isActive: (row: TData) => boolean;
  /** Rows that belong to the parent filter (club type, category): the tab numbers count only them. */
  inScope?: ((row: TData) => boolean) | undefined;
  canCreate: boolean;
  /** The delete capability: it decides whether the finding says who can deactivate. */
  canDeactivate: boolean;
  onCreate: () => void;
  createDisabled?: boolean;
  /** Extra toolbar controls (a filter select). */
  toolbar?: React.ReactNode;
  /** Tapping a row on a phone opens its editor. */
  onRowOpen?: ((row: TData) => void) | undefined;
  /** Dialogs and other siblings. */
  children?: React.ReactNode;
};

/**
 * The page every client-side catalog (the whole list is loaded and filtered in
 * the browser) shares: title, finding sentence, «Nueva …», tabs Activos /
 * Inactivos with their numbers, search, the table (two-line list on a phone)
 * and the empty states. The `active` column of the table carries the tab
 * (`"active"` / `"inactive"`).
 */
export function ClientCatalogPage<TData>({
  slug,
  title,
  table,
  data,
  isActive,
  inScope,
  canCreate,
  canDeactivate,
  onCreate,
  createDisabled,
  toolbar,
  onRowOpen,
  children,
}: ClientCatalogPageProps<TData>) {
  const words = useCatalogWords(slug);
  const t = useStatusT();

  const activeColumn = table.getColumn("active");
  const status: CatalogStatus = activeColumn?.getFilterValue() === "inactive" ? "inactive" : "active";
  const counts = React.useMemo(() => {
    const scoped = inScope ? data.filter(inScope) : data;
    const active = scoped.filter(isActive).length;
    return { active, inactive: scoped.length - active };
  }, [data, inScope, isActive]);

  const searchColumn = table.getColumn("search");
  const query = ((searchColumn?.getFilterValue() as string | undefined) ?? "").trim();
  const finding = useCatalogFinding(words, counts, canDeactivate);
  const newLabel = t("newEntity", { one: words.one, gender: words.gender });

  const createButton = canCreate ? (
    <Button onClick={onCreate} disabled={createDisabled ?? false}>
      <Plus className="size-4" />
      {newLabel}
    </Button>
  ) : null;

  return (
    <div className="@container/main flex flex-col gap-4 md:gap-6">
      <CatalogPageHeader title={title} description={finding} actions={createButton} />

      <CatalogStatusTabs
        value={status}
        onValueChange={(next) => {
          activeColumn?.setFilterValue(next);
          table.setPageIndex(0);
        }}
        activeCount={counts.active}
        inactiveCount={counts.inactive}
      />

      <div className="flex flex-wrap gap-3">
        <InputGroup className="w-full sm:w-72">
          <InputGroupAddon>
            <Search className="size-4" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={t("searchPlaceholder", { many: words.many })}
            value={(searchColumn?.getFilterValue() as string | undefined) ?? ""}
            onChange={(event) => {
              searchColumn?.setFilterValue(event.target.value);
              table.setPageIndex(0);
            }}
            placeholder={t("searchPlaceholder", { many: words.many })}
          />
        </InputGroup>
        {toolbar}
      </div>

      <CatalogTableView<TData>
        table={table}
        entity={words.one}
        entityPlural={words.many}
        {...(onRowOpen ? { onRowOpen: (row) => onRowOpen(row.original) } : {})}
        emptyState={
          <CatalogEmpty
            status={status}
            words={words}
            query={query}
            filtered={!query && table.getState().columnFilters.some((f) => f.id !== "active" && f.id !== "search" && f.value && f.value !== "all")}
            onClearSearch={() => {
              searchColumn?.setFilterValue("");
              table.setPageIndex(0);
            }}
            create={createButton && status === "active" && !query ? createButton : undefined}
          />
        }
      />
      {children}
    </div>
  );
}
