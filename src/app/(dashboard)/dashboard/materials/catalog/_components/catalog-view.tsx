"use client";

import { Fragment, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Info, MoreHorizontal, Package } from "lucide-react";
import { MoneyFormat } from "@/components/materials/money-format";
import { useMaterialsErrorMessage } from "@/components/materials/use-materials-error";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { ErrorState, ErrorStateTableRow } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { deleteProduct, updateProduct } from "@/lib/api/materials";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import {
  CATALOG_PAGE_SIZE,
  catalogFiltered,
  groupCatalogRows,
  type CatalogState,
} from "@/lib/materials/catalog-state";
import { MATERIALS_LOW_STOCK_MAX } from "@/lib/materials/order-state";
import { MATERIALS_CATALOG_HREF } from "@/lib/materials/routes";
import { formatMaterialsMoney } from "@/components/materials/format";
import { cn } from "@/lib/utils";
import type { MaterialCatalogCategoryCount, MaterialInventoryProduct } from "@/lib/types/materials";
import { CatalogFilters, useCatalogUrl, type CatalogFieldOption } from "./catalog-filters";
import { ProductSheet } from "./product-sheet";
import { StockFigure } from "./stock-adjust";
import { InactiveChip, StockLevelChip, useProgramLabel } from "./stock-chips";

const COLUMNS = 5;

export function CatalogView({
  state,
  rows,
  total,
  pageSize = CATALOG_PAGE_SIZE,
  byCategory,
  counts,
  canOperate,
  showField,
  fields,
  loadFailure,
}: {
  state: CatalogState;
  rows: MaterialInventoryProduct[];
  total: number;
  /** The API clamps the page (500 for one field, 100 otherwise). */
  pageSize?: number;
  byCategory: MaterialCatalogCategoryCount[];
  counts: { total: number; agotados: number; pocas: number } | null;
  canOperate: boolean;
  showField: boolean;
  fields: CatalogFieldOption[];
  loadFailure: ErrorStateFromError | null;
}) {
  const t = useTranslations("materials.catalog");
  const errors = useMaterialsErrorMessage();
  const router = useRouter();
  const go = useCatalogUrl();
  const programLabel = useProgramLabel();
  const groups = useMemo(() => groupCatalogRows(rows, byCategory), [rows, byCategory]);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [toggleTarget, setToggleTarget] = useState<MaterialInventoryProduct | null>(null);

  // The sheet follows the refreshed row after a stock change.
  const sheetProduct = sheetId ? (rows.find((r) => r.id === sheetId) ?? null) : null;

  function toggleGroup(id: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function activate(product: MaterialInventoryProduct) {
    try {
      await updateProduct(product.id, { active: true });
      toast.success(t("toggle.activated", { title: product.title }));
      router.refresh();
    } catch (error) {
      toast.error(errors.fromError(error, "product").message);
    }
  }

  function requestToggle(product: MaterialInventoryProduct) {
    if (product.active) setToggleTarget(product);
    else void activate(product);
  }

  const subLine = (p: MaterialInventoryProduct) => {
    const parts = [p.sku, programLabel(p.programa)];
    const options = p.variants?.options.length ?? p.variant_count;
    if (options > 0) {
      parts.push(
        p.variants?.type === "color" ? t("row.colores", { count: options }) : t("row.tallas", { count: options }),
      );
    }
    return parts.join(" · ");
  };

  const filtered = catalogFiltered(state);
  const emptyBlock = (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center" data-slot="catalog-empty">
      <Package className="size-6 text-muted-foreground" aria-hidden="true" />
      {filtered ? (
        <>
          <p className="font-medium">{t("empty.filtered")}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => go({ cat: null, program: null, stock: null, active: null, q: null })}
          >
            {t("empty.clearFilters")}
          </Button>
        </>
      ) : (
        <>
          <p className="font-medium">{t("empty.none")}</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {canOperate ? t("empty.noneOperate") : t("empty.noneSupervise")}
          </p>
        </>
      )}
    </div>
  );

  const errorTitle = t("finding.error");
  const showFooter = !loadFailure && rows.length > 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const groupSummary = (g: (typeof groups)[number]) => {
    const parts: ReactNode[] = [t("group.products", { count: g.count.products })];
    if (g.count.agotados > 0) {
      parts.push(
        <span key="a" className="text-destructive">
          {t("group.agotados", { count: g.count.agotados })}
        </span>,
      );
    }
    if (g.count.pocas > 0) {
      parts.push(
        <span key="p" className="text-warning-foreground dark:text-warning">
          {t("group.pocas", { count: g.count.pocas })}
        </span>,
      );
    }
    return parts.map((part, i) => (
      <Fragment key={i}>
        {i > 0 ? " · " : null}
        {part}
      </Fragment>
    ));
  };

  const rowMenu = (p: MaterialInventoryProduct) =>
    canOperate ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("row.menu", { title: p.title })}
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem asChild>
            <Link href={`${MATERIALS_CATALOG_HREF}/${p.id}/edit`}>{t("row.edit")}</Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => requestToggle(p)}>
            {p.active ? t("row.deactivate") : t("row.activate")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;

  const stockCell = (p: MaterialInventoryProduct) => (
    <span className="inline-flex items-center justify-end gap-2">
      {p.active ? <StockLevelChip stock={p.stock} /> : null}
      {p.variant_count > 0 ? (
        <span className="px-2 font-medium tabular-nums text-foreground">{p.stock}</span>
      ) : (
        <StockFigure canAdjust={canOperate} target={{ productId: p.id, title: p.title, stock: p.stock }} />
      )}
    </span>
  );

  return (
    <div className="space-y-4">
      <CatalogFilters state={state} showField={showField} fields={fields} counts={counts} />

      <section aria-label={t("table.label")}>
        <DataTableShell>
          {/* ≥md: grouped table */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">{t("table.product")}</TableHead>
                  <TableHead className="text-right">{t("table.price")}</TableHead>
                  <TableHead className="text-right">{t("table.stock")}</TableHead>
                  <TableHead>{t("table.status")}</TableHead>
                  <TableHead className="pr-5 text-right">
                    <span className="sr-only">{t("table.actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              {loadFailure ? (
                <TableBody>
                  <ErrorStateTableRow
                    colSpan={COLUMNS}
                    kind={loadFailure.kind}
                    {...(loadFailure.detail ? { detail: loadFailure.detail } : {})}
                    title={errorTitle}
                    retry
                  />
                </TableBody>
              ) : rows.length === 0 ? (
                <TableBody>
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={COLUMNS} className="p-0 whitespace-normal">
                      {emptyBlock}
                    </TableCell>
                  </TableRow>
                </TableBody>
              ) : (
                groups.map((g) => {
                  const open = !collapsed.has(g.id);
                  return (
                    <TableBody key={g.id} data-category={g.id}>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <th scope="rowgroup" colSpan={COLUMNS} className="p-0 text-left font-normal">
                          <button
                            type="button"
                            aria-expanded={open}
                            onClick={() => toggleGroup(g.id)}
                            className="flex w-full items-center gap-2 px-5 py-2 text-sm outline-none focus-visible:bg-muted"
                          >
                            {open ? (
                              <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
                            ) : (
                              <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                            )}
                            <span className="font-semibold text-foreground">{g.label}</span>
                            <span className="text-xs text-muted-foreground tabular-nums">{groupSummary(g)}</span>
                          </button>
                        </th>
                      </TableRow>
                      {open
                        ? g.products.map((p) => (
                            <Fragment key={p.id}>
                              <TableRow
                                data-product-id={p.id}
                                className={cn("cursor-pointer", !p.active && "text-muted-foreground")}
                                onClick={() => setSheetId(p.id)}
                              >
                                <TableCell className="min-w-40 pl-5 whitespace-normal">
                                  <div className="flex min-w-0 flex-col">
                                    <button
                                      type="button"
                                      className="w-fit text-left font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:underline"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSheetId(p.id);
                                      }}
                                    >
                                      {p.title}
                                    </button>
                                    <span className="text-xs text-muted-foreground tabular-nums">{subLine(p)}</span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                  <MoneyFormat centavos={p.price_centavos} className="font-medium" />
                                </TableCell>
                                <TableCell className="text-right">{stockCell(p)}</TableCell>
                                <TableCell>{p.active ? null : <InactiveChip />}</TableCell>
                                <TableCell className="pr-5 text-right">{rowMenu(p)}</TableCell>
                              </TableRow>
                              {p.variants?.options.map((option) => (
                                <TableRow key={option.id} data-option-id={option.id} className="hover:bg-transparent">
                                  <TableCell className="pl-10 text-sm whitespace-normal text-muted-foreground">
                                    {t("row.option", { type: p.variants!.type, label: option.label })}
                                  </TableCell>
                                  <TableCell />
                                  <TableCell className="text-right">
                                    <span className="inline-flex items-center justify-end gap-2">
                                      {p.active ? <StockLevelChip stock={option.stock} /> : null}
                                      <StockFigure
                                        canAdjust={canOperate}
                                        target={{
                                          productId: p.id,
                                          title: p.title,
                                          stock: option.stock,
                                          option: { id: option.id, label: option.label },
                                        }}
                                      />
                                    </span>
                                  </TableCell>
                                  <TableCell />
                                  <TableCell />
                                </TableRow>
                              ))}
                            </Fragment>
                          ))
                        : null}
                    </TableBody>
                  );
                })
              )}
            </Table>
          </div>

          {/* <md: list grouped by category; a row opens the sheet */}
          <div className="md:hidden">
            {loadFailure ? (
              <ErrorState
                kind={loadFailure.kind}
                {...(loadFailure.detail ? { detail: loadFailure.detail } : {})}
                title={errorTitle}
                retry
              />
            ) : rows.length === 0 ? (
              emptyBlock
            ) : (
              <ul>
                {groups.map((g) => (
                  <Fragment key={g.id}>
                    <li className="border-b bg-muted/50 px-4 py-2 text-sm">
                      <span className="font-semibold text-foreground">{g.label}</span>{" "}
                      <span className="text-xs text-muted-foreground tabular-nums">{groupSummary(g)}</span>
                    </li>
                    {g.products.map((p) => (
                      <li key={p.id} className="border-b last:border-b-0">
                        <button
                          type="button"
                          onClick={() => setSheetId(p.id)}
                          className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 px-4 py-3 text-left outline-none focus-visible:bg-muted"
                        >
                          <span className="truncate font-medium text-foreground">{p.title}</span>
                          <span className="text-right font-medium tabular-nums text-foreground">{p.stock}</span>
                          <span className="truncate text-xs text-muted-foreground tabular-nums">
                            {[p.sku, formatMaterialsMoney(p.price_centavos), programLabel(p.programa)].join(" · ")}
                          </span>
                          <span className="text-right text-xs text-muted-foreground">
                            {mobileStockNote(p, t)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </Fragment>
                ))}
              </ul>
            )}
          </div>

          {showFooter ? (
            <div className="flex flex-col gap-1 border-t px-5 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <span>{t("footer.count", { count: total })}</span>
              <span>
                {canOperate
                  ? t("footer.tap", { max: MATERIALS_LOW_STOCK_MAX })
                  : t("footer.low", { max: MATERIALS_LOW_STOCK_MAX })}
              </span>
            </div>
          ) : null}
        </DataTableShell>
      </section>

      {showFooter && totalPages > 1 ? (
        <DataTablePagination
          page={state.page}
          totalPages={totalPages}
          total={total}
          limit={pageSize}
          onPageChange={(page) => go({ page: String(page) })}
        />
      ) : null}

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>{t("notes.stock")}</span>
      </p>

      <ProductSheet
        product={sheetProduct}
        canOperate={canOperate}
        onOpenChange={(open) => {
          if (!open) setSheetId(null);
        }}
        onToggle={requestToggle}
      />

      <ConfirmDialog
        open={toggleTarget !== null}
        onOpenChange={(open) => {
          if (!open) setToggleTarget(null);
        }}
        title={toggleTarget ? t("toggle.title", { title: toggleTarget.title }) : ""}
        description={t("toggle.text")}
        confirmLabel={t("toggle.confirm")}
        tone="destructive"
        onConfirm={async () => {
          if (!toggleTarget) return;
          try {
            await deleteProduct(toggleTarget.id);
          } catch (error) {
            throw new Error(errors.fromError(error, "product").message);
          }
          toast.success(t("toggle.deactivated", { title: toggleTarget.title }));
          setToggleTarget(null);
          router.refresh();
        }}
      />
    </div>
  );
}

function mobileStockNote(
  p: MaterialInventoryProduct,
  t: ReturnType<typeof useTranslations<"materials.catalog">>,
): ReactNode {
  if (!p.active) return t("row.inactive");
  if (p.stock <= 0) return <span className="font-medium text-destructive">{t("row.out")}</span>;
  if (p.stock <= MATERIALS_LOW_STOCK_MAX) {
    return <span className="font-medium text-warning-foreground dark:text-warning">{t("row.low")}</span>;
  }
  const options = p.variants?.options.length ?? p.variant_count;
  if (options > 0) {
    return p.variants?.type === "color" ? t("row.colores", { count: options }) : t("row.tallas", { count: options });
  }
  return t("row.pieces");
}
