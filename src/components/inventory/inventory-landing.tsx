"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { AlertTriangle, CheckCircle2, ChevronRight, Package, Search } from "lucide-react";
import { ClubSectionsLogos } from "@/components/finances/club-sections-logos";
import { formatMaterialsMoney, SHORT_DATE } from "@/components/materials/format";
import { DataTablePagination } from "@/components/shared/data-table-pagination";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { ErrorState, ErrorStateTableRow } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { ErrorStateFromError } from "@/lib/api/error-state";
import type { InventorySummaryClub } from "@/lib/api/inventory";
import {
  attentionItems,
  filterSummaryClubs,
  INVENTORY_ATTENTION_PREVIEW,
  INVENTORY_CLUBS_PAGE_SIZE,
  parseDecimal,
  sortSummaryClubs,
} from "@/lib/inventory/overview";
import { inventoryClubHref, inventoryLandingHref } from "@/lib/inventory/routes";
import { cn } from "@/lib/utils";

const WARN_TEXT = "text-warning-foreground dark:text-warning";
const ALL_FIELDS = "all";

export interface InventoryLandingProps {
  /** Null when I1 failed: both blocks show the error inside them. */
  clubs: InventorySummaryClub[] | null;
  loadFailure: ErrorStateFromError | null;
  multiField: boolean;
  /** Local Fields offered by the field select (only for multi-field readers). */
  fields: Array<{ local_field_id: number; name: string }>;
  fieldFilter: number | null;
}

/** «Inventario de clubes»: the clubs that ask for attention, then every club of the territory. */
export function InventoryLanding({ clubs, loadFailure, multiField, fields, fieldFilter }: InventoryLandingProps) {
  const t = useTranslations("inventory.landing");
  const format = useFormatter();
  const router = useRouter();
  const [showAllAttention, setShowAllAttention] = useState(false);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => sortSummaryClubs(clubs ?? []), [clubs]);
  const attention = useMemo(() => sorted.filter((club) => club.attention), [sorted]);
  const shownAttention = showAllAttention ? attention : attention.slice(0, INVENTORY_ATTENTION_PREVIEW);
  const matching = useMemo(() => filterSummaryClubs(sorted, q), [sorted, q]);
  const totalPages = Math.max(1, Math.ceil(matching.length / INVENTORY_CLUBS_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = matching.slice((currentPage - 1) * INVENTORY_CLUBS_PAGE_SIZE, currentPage * INVENTORY_CLUBS_PAGE_SIZE);

  const shortDate = (iso: string) => format.dateTime(new Date(iso), SHORT_DATE);
  const money = (club: InventorySummaryClub) =>
    formatMaterialsMoney(Math.round(parseDecimal(club.value_estimated) * 100));
  const open = (club: InventorySummaryClub) => router.push(inventoryClubHref(club.club_id));

  const clubLink = (club: InventorySummaryClub) => (
    <Link
      href={inventoryClubHref(club.club_id)}
      prefetch={false}
      className="font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:underline"
      onClick={(e) => e.stopPropagation()}
    >
      {club.name}
    </Link>
  );

  const badCell = (club: InventorySummaryClub) => {
    const parts = [
      club.bad > 0 ? t("attention.bad", { count: club.bad }) : null,
      club.regular > 0 ? t("attention.regular", { count: club.regular }) : null,
    ].filter(Boolean);
    return (
      <span className={cn("tabular-nums", club.bad > 0 && cn("font-medium", WARN_TEXT))}>{parts.join(" · ")}</span>
    );
  };

  // ─── «Piden atención» ──────────────────────────────────────────────────────

  const attentionColumns = multiField ? 6 : 5;
  const attentionEmpty = (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center" data-slot="attention-empty">
      <CheckCircle2 className="size-6 text-success" aria-hidden="true" />
      <p className="font-medium">{t("attention.emptyTitle")}</p>
      <p className="max-w-md text-sm text-muted-foreground">{t("attention.emptyText")}</p>
    </div>
  );

  const attentionBlock = (
    <section aria-labelledby="inv-attention-h" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="inv-attention-h" className="text-base font-semibold tracking-tight text-foreground">
          {t("attention.heading")}
          {clubs ? <span className="font-normal text-muted-foreground tabular-nums"> · {attention.length}</span> : null}
        </h2>
        {attention.length > INVENTORY_ATTENTION_PREVIEW ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowAllAttention((v) => !v)}>
            {showAllAttention ? t("attention.showLess") : t("attention.showAll", { count: attention.length })}
          </Button>
        ) : null}
      </div>
      <DataTableShell>
        <div className="hidden md:block">
          <Table aria-label={t("attention.label")}>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">{t("columns.club")}</TableHead>
                <TableHead>{t("columns.sections")}</TableHead>
                {multiField ? <TableHead>{t("columns.field")}</TableHead> : null}
                <TableHead className="text-right">{t("columns.bad")}</TableHead>
                <TableHead className="text-right">{t("columns.lastChange")}</TableHead>
                <TableHead className="w-10 pr-5">
                  <span className="sr-only">{t("columns.open")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadFailure ? (
                <ErrorStateTableRow
                  colSpan={attentionColumns}
                  kind={loadFailure.kind}
                  {...(loadFailure.detail ? { detail: loadFailure.detail } : {})}
                  title={t("attention.error")}
                  retry
                />
              ) : attention.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={attentionColumns} className="p-0 whitespace-normal">
                    {attentionEmpty}
                  </TableCell>
                </TableRow>
              ) : (
                shownAttention.map((club) => (
                  <TableRow
                    key={club.club_id}
                    data-club-id={club.club_id}
                    className="cursor-pointer"
                    aria-label={t("attention.rowLabel", { club: club.name, bad: club.bad, regular: club.regular })}
                    onClick={() => open(club)}
                  >
                    <TableCell className="pl-5">{clubLink(club)}</TableCell>
                    <TableCell>
                      <ClubSectionsLogos sections={club.sections} />
                    </TableCell>
                    {multiField ? <TableCell>{club.local_field.name}</TableCell> : null}
                    <TableCell className="text-right">{badCell(club)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {club.last_change_at ? shortDate(club.last_change_at) : "—"}
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <div className="md:hidden">
          {loadFailure ? (
            <ErrorState
              variant="inline"
              kind={loadFailure.kind}
              {...(loadFailure.detail ? { detail: loadFailure.detail } : {})}
              title={t("attention.error")}
              retry
            />
          ) : attention.length === 0 ? (
            attentionEmpty
          ) : (
            <ul aria-label={t("attention.label")}>
              {shownAttention.map((club) => (
                <li key={club.club_id} className="border-b last:border-b-0">
                  <MobileRow
                    href={inventoryClubHref(club.club_id)}
                    title={club.name}
                    value={
                      <span className={cn("font-medium", WARN_TEXT)}>
                        {t("attention.mobileValue", { count: attentionItems(club) })}
                      </span>
                    }
                    sub={[
                      t("attention.mobileSub", { count: club.items }),
                      multiField ? club.local_field.name : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    valueSub={club.last_change_at ? shortDate(club.last_change_at) : ""}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </DataTableShell>
    </section>
  );

  // ─── «Todos los clubes» ────────────────────────────────────────────────────

  const allColumns = multiField ? 8 : 7;
  const allEmpty =
    q.trim() !== "" ? (
      <div className="flex flex-col items-center gap-2 px-6 py-10 text-center" data-slot="clubs-empty">
        <Search className="size-6 text-muted-foreground" aria-hidden="true" />
        <p className="font-medium">{t("all.searchEmpty")}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => setQ("")}>
          {t("all.clearSearch")}
        </Button>
      </div>
    ) : (
      <div className="flex flex-col items-center gap-2 px-6 py-10 text-center" data-slot="clubs-empty">
        <Package className="size-6 text-muted-foreground" aria-hidden="true" />
        <p className="font-medium">{t("all.empty")}</p>
      </div>
    );

  const attentionCell = (club: InventorySummaryClub) => {
    const count = attentionItems(club);
    if (count === 0) return <span className="text-muted-foreground tabular-nums">0</span>;
    return (
      <span className="inline-flex flex-col items-end">
        <span className={cn("inline-flex items-center gap-1 tabular-nums", club.bad > 0 && cn("font-medium", WARN_TEXT))}>
          {club.bad > 0 ? <AlertTriangle className="size-3" aria-hidden="true" /> : null}
          {count}
        </span>
        {club.bad > 0 ? (
          <span className="text-xs text-muted-foreground tabular-nums">{t("all.inBad", { count: club.bad })}</span>
        ) : null}
      </span>
    );
  };

  const mobileValueSub = (club: InventorySummaryClub) => {
    const count = attentionItems(club);
    if (count > 0) return <span className={WARN_TEXT}>{t("all.mobileAttention", { count })}</span>;
    return club.items > 0 ? t("all.allGood") : t("all.noInventory");
  };

  const fieldSelect =
    multiField && fields.length > 1 ? (
      <Select
        value={fieldFilter !== null ? String(fieldFilter) : ALL_FIELDS}
        onValueChange={(value) => {
          setPage(1);
          router.replace(inventoryLandingHref(value === ALL_FIELDS ? null : Number(value)), { scroll: false });
        }}
      >
        <SelectTrigger className="w-full sm:w-60" aria-label={t("columns.field")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_FIELDS}>{t("all.allFields")}</SelectItem>
          {fields.map((field) => (
            <SelectItem key={field.local_field_id} value={String(field.local_field_id)}>
              {field.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ) : null;

  const allBlock = (
    <section aria-labelledby="inv-all-h" className="space-y-3">
      <h2 id="inv-all-h" className="text-base font-semibold tracking-tight text-foreground">
        {t("all.heading")}
      </h2>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {fieldSelect}
        <div className="relative w-full sm:w-64">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={q}
            placeholder={t("all.search")}
            aria-label={t("all.searchLabel")}
            className="pl-9"
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>
      <DataTableShell>
        <div className="hidden md:block">
          <Table aria-label={t("all.label")}>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">{t("columns.club")}</TableHead>
                <TableHead>{t("columns.sections")}</TableHead>
                {multiField ? <TableHead>{t("columns.field")}</TableHead> : null}
                <TableHead className="text-right">{t("columns.items")}</TableHead>
                <TableHead className="text-right">{t("columns.pieces")}</TableHead>
                <TableHead className="text-right">{t("columns.attention")}</TableHead>
                <TableHead className="text-right">{t("columns.value")}</TableHead>
                <TableHead className="pr-5 text-right">{t("columns.lastChange")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadFailure ? (
                <ErrorStateTableRow
                  colSpan={allColumns}
                  kind={loadFailure.kind}
                  {...(loadFailure.detail ? { detail: loadFailure.detail } : {})}
                  title={t("finding.error")}
                  retry
                />
              ) : pageRows.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={allColumns} className="p-0 whitespace-normal">
                    {allEmpty}
                  </TableCell>
                </TableRow>
              ) : (
                pageRows.map((club) => (
                  <TableRow
                    key={club.club_id}
                    data-club-id={club.club_id}
                    className="cursor-pointer"
                    aria-label={t("all.rowLabel", {
                      club: club.name,
                      items: club.items,
                      attention: attentionItems(club),
                    })}
                    onClick={() => open(club)}
                  >
                    <TableCell className="pl-5">{clubLink(club)}</TableCell>
                    <TableCell>
                      <ClubSectionsLogos sections={club.sections} />
                    </TableCell>
                    {multiField ? <TableCell>{club.local_field.name}</TableCell> : null}
                    <TableCell className="text-right tabular-nums">{club.items}</TableCell>
                    <TableCell className="text-right tabular-nums">{club.pieces}</TableCell>
                    <TableCell className="text-right">{attentionCell(club)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {club.items > 0 ? money(club) : <span className="font-normal text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      {club.last_change_at ? (
                        <span className="tabular-nums">{shortDate(club.last_change_at)}</span>
                      ) : (
                        <span className="text-muted-foreground">{t("all.noInventory")}</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <div className="md:hidden">
          {loadFailure ? (
            <ErrorState
              variant="inline"
              kind={loadFailure.kind}
              {...(loadFailure.detail ? { detail: loadFailure.detail } : {})}
              title={t("finding.error")}
              retry
            />
          ) : pageRows.length === 0 ? (
            allEmpty
          ) : (
            <ul aria-label={t("all.label")}>
              {pageRows.map((club) => (
                <li key={club.club_id} className="border-b last:border-b-0">
                  <MobileRow
                    href={inventoryClubHref(club.club_id)}
                    title={club.name}
                    value={club.items > 0 ? money(club) : "—"}
                    sub={[
                      t("all.mobileSub", { items: club.items, pieces: club.pieces }),
                      multiField ? club.local_field.name : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    valueSub={mobileValueSub(club)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        {!loadFailure && pageRows.length > 0 ? (
          <div className="flex flex-col gap-1 border-t px-5 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>{t("all.footerSort")}</span>
            <span>{t("all.footerSource")}</span>
          </div>
        ) : null}
      </DataTableShell>
      {totalPages > 1 ? (
        <DataTablePagination
          page={currentPage}
          totalPages={totalPages}
          total={matching.length}
          limit={INVENTORY_CLUBS_PAGE_SIZE}
          onPageChange={setPage}
        />
      ) : null}
    </section>
  );

  return (
    <TooltipProvider>
      <div className="space-y-8">
        {attentionBlock}
        {allBlock}
      </div>
    </TooltipProvider>
  );
}

/** Two-line phone row: name and figure, then what it holds and its state. */
function MobileRow({
  href,
  title,
  value,
  sub,
  valueSub,
}: {
  href: string;
  title: string;
  value: ReactNode;
  sub: ReactNode;
  valueSub: ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 px-4 py-3 text-left outline-none focus-visible:bg-muted"
    >
      <span className="truncate font-medium text-foreground">{title}</span>
      <span className="text-right font-medium tabular-nums text-foreground">{value}</span>
      <span className="truncate text-xs text-muted-foreground tabular-nums">{sub}</span>
      <span className="text-right text-xs text-muted-foreground tabular-nums">{valueSub}</span>
    </Link>
  );
}
