"use client";

import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { RowActions, RowActionsHead } from "@/components/shared/row-actions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { CatalogFormDialog } from "@/components/catalogs/catalog-form-dialog";
import { useCatalogWords, useStatusT } from "@/components/catalogs/shared/catalog-i18n";
import { catalogRowActions } from "@/components/catalogs/shared/catalog-row-actions";
import { CatalogEmpty } from "@/components/catalogs/shared/catalog-states";
import { CatalogMobileList } from "@/components/catalogs/shared/catalog-mobile-list";
import { CatalogStatusTabs, type CatalogStatus } from "@/components/catalogs/shared/catalog-status-tabs";
import { useCatalogFinding } from "@/components/catalogs/shared/use-catalog-finding";
import { useCatalogStatusFlow } from "@/components/catalogs/shared/use-catalog-status-flow";
import type { EntityConfig, EntityKey } from "@/lib/catalogs/entities";
import type { CatalogItem } from "@/lib/catalogs/service";
import {
  deactivateCatalogItemAction,
  reactivateCatalogItemAction,
  type CatalogActionState,
} from "@/lib/catalogs/actions";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { CatalogPageHeader as PageHeader } from "@/components/catalogs/catalog-page-header";

// ─── Types ───────────────────────────────────────────────────────────────────

type SelectOption = { label: string; value: number };

type BoundAction = (prevState: CatalogActionState, formData: FormData) => Promise<CatalogActionState>;
type UpdateActionBase = (
  entityKey: EntityKey,
  id: number | string,
  redirectTo: string,
  _: CatalogActionState,
  formData: FormData,
) => Promise<CatalogActionState>;

interface CatalogCrudPageProps {
  config: EntityConfig;
  items: CatalogItem[];
  selectOptions: Record<string, SelectOption[]>;
  displaySelectOptions?: Record<string, SelectOption[]>;
  createAction: BoundAction;
  updateActionBase: UpdateActionBase;
  entityKey: EntityKey;
  routeBase: string;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

/** Years have no name of their own: «2025–2026» from the two dates. */
function yearSpan(item: CatalogItem): string | null {
  const start = String(item.start_date ?? "").slice(0, 4);
  const end = String(item.end_date ?? "").slice(0, 4);
  if (!start) return null;
  return end && end !== start ? `${start}–${end}` : start;
}

/** A date from the API (`2026-01-01T00:00:00.000Z` or `2026-01-01`) as «1 ene 2026». Calendar dates carry no zone, so read them in UTC. */
function formatDate(value: unknown, locale: string): string {
  const text = String(value ?? "").trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (!match) return text || "—";
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

// ─── CatalogCrudPage ──────────────────────────────────────────────────────────

export function CatalogCrudPage({
  config,
  items,
  selectOptions,
  displaySelectOptions = {},
  createAction,
  updateActionBase,
  entityKey,
  routeBase,
  canCreate,
  canEdit,
  canDelete,
}: CatalogCrudPageProps) {
  const tEntities = useTranslations("catalogs.entities");
  const tActions = useTranslations("catalogs.actions");
  const tCatalogs = useTranslations("catalogs");
  const statusT = useStatusT();
  const locale = useLocale();
  const words = useCatalogWords(entityKey);
  const entityTitle = tEntities(`${config.key}.title`);
  const entitySingular = tEntities(`${config.key}.singular`);
  const entityDescription = tEntities(`${config.key}.description`);

  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<CatalogItem | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [status, setStatus] = useState<CatalogStatus>("active");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const mutationsEnabled = config.allowMutations !== false;
  const showCreate = canCreate ?? mutationsEnabled;
  const showEdit = canEdit ?? mutationsEnabled;
  const showDelete = canDelete ?? mutationsEnabled;
  const displayFields = config.fields.filter((f) => f.type !== "checkbox");

  const getItemId = (item: CatalogItem): string | null => {
    const rawId = item[config.idField];
    if (rawId === null || rawId === undefined) return null;
    const normalized = String(rawId).trim();
    return normalized.length > 0 ? normalized : null;
  };
  const nameOf = (item: CatalogItem): string => {
    const own = item[config.nameField];
    return own != null && String(own) !== "" ? String(own) : (yearSpan(item) ?? getItemId(item) ?? "");
  };

  const counts = useMemo(() => {
    const inactive = items.filter((item) => item.active === false).length;
    return { active: items.length - inactive, inactive };
  }, [items]);
  const finding = useCatalogFinding(words, counts, showDelete);

  const normalizedSearch = normalizeText(searchQuery);
  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        if ((item.active === false) !== (status === "inactive")) return false;
        if (normalizedSearch) {
          const label = String(item[config.nameField] ?? yearSpan(item) ?? "");
          const haystack = normalizeText(`${label} ${item.start_date ?? ""} ${item.end_date ?? ""}`);
          if (!haystack.includes(normalizedSearch)) return false;
        }
        return true;
      }),
    [items, status, normalizedSearch, config.nameField],
  );

  const flow = useCatalogStatusFlow<CatalogItem>({
    words,
    nameOf,
    deactivate: (item) => deactivateCatalogItemAction(entityKey, getItemId(item) ?? ""),
    reactivate: (item) => reactivateCatalogItemAction(entityKey, getItemId(item) ?? ""),
  });

  const totalPages = Math.max(Math.ceil(filteredItems.length / pageSize), 1);
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredItems.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const getDisplayValue = (item: CatalogItem, field: (typeof displayFields)[number]): string => {
    const val = item[field.name];
    if (field.type === "date") return formatDate(val, locale);
    if (field.type === "select" && field.optionsEntityKey) {
      const opts =
        displaySelectOptions[field.optionsEntityKey] ?? selectOptions[field.optionsEntityKey] ?? [];
      const match = opts.find((o) => o.value === Number(val));
      return match?.label ?? String(val ?? "—");
    }
    return val != null ? String(val) : "—";
  };

  const rowActionsFor = (item: CatalogItem, itemId: string | null) => {
    const inactive = item.active === false;
    return catalogRowActions({
      inactive,
      // Inactive rows are read-only for whoever cannot reactivate.
      canEdit: showEdit && Boolean(itemId) && (!inactive || showDelete),
      canDelete: showDelete && Boolean(itemId),
      labels: {
        edit: statusT("edit"),
        viewKids: "",
        deactivate: statusT("deactivate"),
        reactivate: statusT("reactivate"),
      },
      onEdit: () => setEditItem(item),
      onDeactivate: () => flow.ask(item),
      onReactivate: () => void flow.reactivate(item),
    }).filter((action) => !action.hidden);
  };

  const editItemId = editItem ? getItemId(editItem) : null;
  const hasRowActions = showEdit || showDelete;
  const newLabel = statusT("newEntity", { one: words.one || entitySingular, gender: words.gender });
  const createButton = showCreate ? (
    <Button size="default" onClick={() => setCreateOpen(true)}>
      <Plus className="mr-1.5 size-4" aria-hidden="true" />
      {newLabel}
    </Button>
  ) : null;

  const resetPage = () => setPage(1);

  return (
    <div className="space-y-6">
      <PageHeader title={entityTitle} description={finding || entityDescription} actions={createButton} />

      <CatalogStatusTabs
        value={status}
        onValueChange={(next) => {
          setStatus(next);
          resetPage();
        }}
        activeCount={counts.active}
        inactiveCount={counts.inactive}
      />

      <InputGroup className="w-full sm:w-72">
        <InputGroupAddon>
          <Search className="size-4" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label={statusT("searchPlaceholder", { many: words.many })}
          value={searchQuery}
          onChange={(event) => {
            setSearchQuery(event.target.value);
            resetPage();
          }}
          placeholder={statusT("searchPlaceholder", { many: words.many })}
        />
      </InputGroup>

      {filteredItems.length === 0 ? (
        <CatalogEmpty
          status={status}
          words={words}
          query={searchQuery.trim()}
          onClearSearch={() => {
            setSearchQuery("");
            resetPage();
          }}
          create={status === "active" && !searchQuery.trim() ? createButton : undefined}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {/* ── Desktop table ── */}
          <div className="hidden md:block">
            <DataTableShell>
              <Table>
                <TableHeader>
                  <TableRow>
                    {displayFields.map((f) => (
                      <TableHead key={f.name}>
                        {tCatalogs(f.label as Parameters<typeof tCatalogs>[0])}
                      </TableHead>
                    ))}
                    {hasRowActions && <RowActionsHead />}
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {pageItems.map((item, idx) => {
                    const itemId = getItemId(item);
                    const rowKey = itemId ? `${config.key}-${itemId}` : `${config.key}-row-${idx}`;
                    const actions = rowActionsFor(item, itemId);

                    return (
                      <TableRow key={rowKey}>
                        {displayFields.map((f, fieldIndex) => {
                          const display = getDisplayValue(item, f);
                          const isLongText = f.type === "textarea";

                          return (
                            <TableCell key={f.name} className={isLongText ? "max-w-[260px]" : undefined}>
                              {isLongText ? (
                                <span className="block truncate text-sm text-muted-foreground" title={display}>
                                  {display}
                                </span>
                              ) : (
                                <span className={fieldIndex === 0 ? "text-sm font-medium" : "text-sm"}>
                                  {display}
                                </span>
                              )}
                            </TableCell>
                          );
                        })}

                        {hasRowActions && (
                          <TableCell>
                            {actions.length > 0 ? <RowActions label={nameOf(item)} actions={actions} /> : null}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </DataTableShell>
          </div>

          {/* ── Phone: two-line rows ── */}
          <CatalogMobileList
            label={statusT("listOf", { many: words.many })}
            items={pageItems.map((item, idx) => {
              const itemId = getItemId(item);
              const actions = rowActionsFor(item, itemId);
              // A catalog with no name column (years) is titled by its own name.
              const named = displayFields.some((f) => f.name === config.nameField);
              const secondary = (named ? displayFields.slice(1, 3) : displayFields.slice(0, 2))
                .map((f) => getDisplayValue(item, f))
                .join(" · ");
              return {
                key: itemId ?? `row-${idx}`,
                title: named && displayFields[0] ? getDisplayValue(item, displayFields[0]) : nameOf(item),
                subtitle: secondary,
                actions: actions.length > 0 ? <RowActions label={nameOf(item)} actions={actions} /> : undefined,
                onOpen: showEdit && itemId && (item.active !== false || showDelete) ? () => setEditItem(item) : undefined,
              };
            })}
          />

          <DataTablePagination
            page={currentPage}
            totalPages={totalPages}
            total={filteredItems.length}
            limit={pageSize}
            limitOptions={PAGE_SIZE_OPTIONS}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}

      {/* ── Dialogs ── */}
      {showCreate && (
        <CatalogFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          title={tActions("create", { entity: entitySingular })}
          createLabel={tActions("create", { entity: entitySingular })}
          fields={config.fields}
          selectOptions={selectOptions}
          formAction={createAction}
        />
      )}

      {showEdit && editItem && editItemId && (
        <CatalogFormDialog
          open={!!editItem}
          onOpenChange={(open) => {
            if (!open) setEditItem(null);
          }}
          title={tActions("edit", { entity: entitySingular })}
          fields={config.fields}
          initialValues={editItem}
          selectOptions={selectOptions}
          formAction={updateActionBase.bind(null, entityKey, editItemId, routeBase)}
        />
      )}

      {flow.dialogs}
    </div>
  );
}
