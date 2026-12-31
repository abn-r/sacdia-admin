"use client";

import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { AlertCircle, AlertTriangle, CheckCircle2, Eye, Image as ImageIcon, Info, MoreHorizontal, Package, Plus, Search } from "lucide-react";
import { ClubSectionsLogos } from "@/components/finances/club-sections-logos";
import { DeleteInventoryDialog, type DeleteInventoryTarget } from "@/components/inventory/delete-inventory-dialog";
import { InventoryItemSheet } from "@/components/inventory/inventory-item-sheet";
import { AmountCell, ConditionCell } from "@/components/inventory/inventory-quick-edit";
import { formatMaterialsMoney, SHORT_DATE } from "@/components/materials/format";
import { QuietNote } from "@/components/materials/quiet-note";
import { SectionLogo } from "@/components/materials/section-logo";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TooltipProvider } from "@/components/ui/tooltip";
import type {
  InventoryClubOverview,
  InventoryCondition,
  InventoryOverviewItem,
  InventoryOverviewSection,
} from "@/lib/api/inventory";
import {
  attentionItems,
  categoryOptions,
  conditionCounts,
  countFilteredItems,
  filterItems,
  findOverviewItem,
  groupByCategory,
  hasClubFilters,
  itemValue,
  parseDecimal,
  type InventoryClubParams,
} from "@/lib/inventory/overview";
import { INVENTORY_HREF, inventoryClubHref, inventoryEditHref, inventoryNewHref } from "@/lib/inventory/routes";
import { cn } from "@/lib/utils";

const WARN_TEXT = "text-warning-foreground dark:text-warning";
const COLUMNS = 8;
const ALL = "all";
const SEARCH_DEBOUNCE_MS = 250;

const money = (pesos: number) => formatMaterialsMoney(Math.round(pesos * 100));

type ConditionFilter = typeof ALL | InventoryCondition;
type DeleteRequest = { item: InventoryOverviewItem; sectionName: string; origin: "row" | "sheet" };

export interface InventoryClubViewProps {
  overview: InventoryClubOverview;
  params: InventoryClubParams;
}

/** One club's inventory: summary, filters, a block per section, the item sheet. */
export function InventoryClubView({ overview, params }: InventoryClubViewProps) {
  const t = useTranslations("inventory.club");
  const tl = useTranslations("inventory.landing");
  const tCond = useTranslations("inventory.condition");
  const format = useFormatter();
  const router = useRouter();
  const { club, summary, sections, viewer } = overview;

  const [query, setQuery] = useState(params.q);
  const [q, setQ] = useState(params.q);
  const [condition, setCondition] = useState<InventoryCondition | null>(params.condition);
  const [cat, setCat] = useState<number | null>(params.cat);
  const [openItem, setOpenItem] = useState<number | null>(params.item);
  const [focusHistory, setFocusHistory] = useState(false);
  const [deleteRequest, setDeleteRequest] = useState<DeleteRequest | null>(null);

  // The URL keeps the filters and the open item (no server round trip: the page already has every item).
  useEffect(() => {
    const href = inventoryClubHref(club.club_id, { q: q || null, condition, cat, item: openItem });
    if (typeof window !== "undefined" && `${window.location.pathname}${window.location.search}` !== href) {
      window.history.replaceState(window.history.state, "", href);
    }
  }, [club.club_id, q, condition, cat, openItem]);

  useEffect(() => {
    if (query.trim() === q) return;
    const timer = window.setTimeout(() => setQ(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query, q]);

  // `?section=` (old links, «Nuevo artículo» returns) brings that block into view once.
  useEffect(() => {
    if (params.section === null) return;
    const heading = document.getElementById(`inv-sec-${params.section}`);
    heading?.scrollIntoView?.({ block: "start" });
    heading?.focus({ preventScroll: true });
  }, [params.section]);

  const filters = { q, condition, cat };
  const filtered = hasClubFilters(filters);
  const counts = useMemo(() => conditionCounts(sections, { q, cat }), [sections, q, cat]);
  const categories = useMemo(() => categoryOptions(sections), [sections]);
  const categoryNames = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const matching = countFilteredItems(sections, filters);
  const opened = findOverviewItem(overview, openItem);

  const shortDate = (iso: string | null) => (iso ? format.dateTime(new Date(iso), SHORT_DATE) : "—");
  const clearFilters = () => {
    setQuery("");
    setQ("");
    setCondition(null);
    setCat(null);
  };
  const openSheet = (item: InventoryOverviewItem, history = false) => {
    setFocusHistory(history);
    setOpenItem(item.inventory_id);
  };
  const jumpTo = (section: InventoryOverviewSection) => {
    const heading = document.getElementById(`inv-sec-${section.club_section_id}`);
    heading?.scrollIntoView?.({ block: "start" });
    heading?.focus({ preventScroll: true });
  };

  const canCreate = viewer.can_create && sections.length > 0;
  const canUpdate = viewer.can_update;
  const canDelete = viewer.can_delete;
  const readOnly = !viewer.can_create && !viewer.can_update && !viewer.can_delete;

  // ─── Header ────────────────────────────────────────────────────────────────

  const registerAction = canCreate ? (
    sections.length === 1 ? (
      <Button asChild>
        <Link href={inventoryNewHref(club.club_id, sections[0]!.club_section_id)} scroll={false}>
          <Plus data-icon="inline-start" aria-hidden="true" />
          {t("register")}
        </Link>
      </Button>
    ) : (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button">
            <Plus data-icon="inline-start" aria-hidden="true" />
            {t("register")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{t("chooseSection")}</DropdownMenuLabel>
          {sections.map((section) => (
            <DropdownMenuItem key={section.club_section_id} asChild>
              <Link href={inventoryNewHref(club.club_id, section.club_section_id)} scroll={false}>
                <SectionLogo clubTypeName={section.club_type_name} />
                {t("registerIn", { section: section.club_type_name })}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    )
  ) : null;

  // ─── Summary ───────────────────────────────────────────────────────────────

  const summaryAttention = attentionItems(summary);
  const summaryCells: Array<[string, ReactNode, boolean?]> = [
    [t("summary.sections"), summary.sections],
    [t("summary.items"), summary.items],
    [t("summary.pieces"), summary.pieces],
    [t("summary.attention"), summaryAttention, summary.bad > 0],
    [t("summary.value"), money(parseDecimal(summary.value_estimated))],
    [t("summary.lastChange"), shortDate(summary.last_change_at)],
  ];

  // ─── Filters ───────────────────────────────────────────────────────────────

  const conditionIcon: Record<InventoryCondition, ReactNode> = {
    bueno: <CheckCircle2 className="size-3.5" aria-hidden="true" />,
    regular: <AlertTriangle className="size-3.5" aria-hidden="true" />,
    malo: <AlertCircle className="size-3.5" aria-hidden="true" />,
  };

  const filterBar = (
    <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
      <div className="relative w-full sm:w-72">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={query}
          placeholder={t("filters.search")}
          aria-label={t("filters.searchLabel")}
          className="pl-9"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              setQ(query.trim());
            }
          }}
        />
      </div>
      <Segmented<ConditionFilter>
        label={t("filters.condition")}
        value={condition ?? ALL}
        onChange={(value) => setCondition(value === ALL ? null : value)}
        className="max-w-full overflow-x-auto"
        options={[
          { value: ALL, label: `${t("filters.all")} ${counts.all}` },
          ...(["bueno", "regular", "malo"] as const).map((c) => ({
            value: c,
            label: `${tCond(c)} ${counts[c]}`,
            icon: conditionIcon[c],
          })),
        ]}
      />
      <Select value={cat !== null ? String(cat) : ALL} onValueChange={(value) => setCat(value === ALL ? null : Number(value))}>
        <SelectTrigger className="w-full sm:w-52" aria-label={t("filters.category")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t("filters.allCategories")}</SelectItem>
          {categories.map((category) => (
            <SelectItem key={category.id} value={String(category.id)}>
              {category.name || t("group.noCategory")}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {sections.length > 1 ? (
        <nav aria-label={t("filters.jump")} className="flex flex-wrap gap-1">
          {sections.map((section) => (
            <Button key={section.club_section_id} type="button" variant="ghost" size="sm" onClick={() => jumpTo(section)}>
              <SectionLogo clubTypeName={section.club_type_name} />
              {section.club_type_name}
            </Button>
          ))}
        </nav>
      ) : null}
    </div>
  );

  // ─── Rows ──────────────────────────────────────────────────────────────────

  const subLine = (item: InventoryOverviewItem) => {
    const parts = [item.serial_number ? t("row.serial", { serial: item.serial_number }) : null, item.location].filter(
      Boolean,
    );
    return parts.length > 0 ? parts.join(" · ") : <span className="text-muted-foreground/80">{t("row.noSerial")}</span>;
  };

  const thumb = (item: InventoryOverviewItem) => {
    const url = item.evidences?.find((e) => e.url)?.url;
    return url ? (
      // eslint-disable-next-line @next/next/no-img-element -- signed R2 URL, not a static asset
      <img src={url} alt="" className="size-10 rounded-md bg-muted object-cover" loading="lazy" />
    ) : (
      <span role="img" aria-label={t("row.noPhoto")} className="flex size-10 items-center justify-center rounded-md bg-muted">
        <ImageIcon className="size-4 text-muted-foreground" aria-hidden="true" />
      </span>
    );
  };

  const rowMenu = (item: InventoryOverviewItem, section: InventoryOverviewSection) =>
    canUpdate || canDelete ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("menu.label", { name: item.name })}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-w-72" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem onSelect={() => openSheet(item, true)}>{t("menu.history")}</DropdownMenuItem>
          {canUpdate ? (
            <DropdownMenuItem asChild>
              <Link href={inventoryEditHref(item.inventory_id, club.club_id, section.club_section_id)} scroll={false}>
                {t("menu.edit")}
              </Link>
            </DropdownMenuItem>
          ) : null}
          {canDelete ? (
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setDeleteRequest({ item, sectionName: section.club_type_name, origin: "row" })}
            >
              {t("menu.delete")}
            </DropdownMenuItem>
          ) : (
            <p className="px-2 py-1.5 text-xs text-muted-foreground" data-slot="delete-why">
              {t("menu.deleteWhy")}
            </p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;

  const groupSummary = (group: ReturnType<typeof groupByCategory>[number]) =>
    [
      t("group.items", { count: group.counts.items }),
      group.counts.bad > 0 ? t("group.bad", { count: group.counts.bad }) : null,
      group.counts.regular > 0 ? t("group.regular", { count: group.counts.regular }) : null,
    ]
      .filter(Boolean)
      .join(" · ");

  const sectionTable = (section: InventoryOverviewSection, items: InventoryOverviewItem[]) => {
    const groups = groupByCategory(items);
    const label = t("section.tableLabel", { section: section.club_type_name });
    return (
      <>
        <div className="hidden md:block">
          <Table aria-label={label}>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14 pl-5">
                  <span className="sr-only">{t("columns.photo")}</span>
                </TableHead>
                <TableHead>{t("columns.item")}</TableHead>
                <TableHead>{t("columns.condition")}</TableHead>
                <TableHead className="text-right">{t("columns.amount")}</TableHead>
                <TableHead className="text-right">{t("columns.value")}</TableHead>
                <TableHead>{t("columns.assigned")}</TableHead>
                <TableHead className="text-right">{t("columns.updated")}</TableHead>
                <TableHead className="w-12 pr-5">
                  <span className="sr-only">{t("columns.actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            {groups.map((group) => (
              <TableBody key={group.id} data-category={group.id}>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <th scope="rowgroup" colSpan={COLUMNS} className="px-5 py-2 text-left text-sm font-normal">
                    <span className="font-semibold text-foreground">{group.name || t("group.noCategory")}</span>{" "}
                    <span className="ml-2 text-xs text-muted-foreground tabular-nums">{groupSummary(group)}</span>
                  </th>
                </TableRow>
                {group.items.map((item) => {
                  const value = itemValue(item);
                  return (
                    <TableRow
                      key={item.inventory_id}
                      data-item-id={item.inventory_id}
                      data-state={openItem === item.inventory_id ? "selected" : undefined}
                      className="cursor-pointer"
                      onClick={() => openSheet(item)}
                    >
                      <TableCell className="pl-5">{thumb(item)}</TableCell>
                      <TableCell className="max-w-72">
                        <div className="flex min-w-0 flex-col">
                          <button
                            type="button"
                            className="w-fit truncate text-left font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:underline"
                            aria-label={t("row.label", {
                              name: item.name,
                              amount: item.amount,
                              condition: tCond(item.condition),
                            })}
                            onClick={(e) => {
                              e.stopPropagation();
                              openSheet(item);
                            }}
                          >
                            {item.name}
                          </button>
                          <span className="truncate text-xs text-muted-foreground tabular-nums">{subLine(item)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <ConditionCell item={item} canUpdate={canUpdate} />
                      </TableCell>
                      <TableCell className="text-right">
                        <AmountCell item={item} canUpdate={canUpdate} />
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {value ? money(value) : <span className="font-normal text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="max-w-40 truncate">
                        {item.assigned_to ?? <span className="text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {shortDate(item.last_change_at ?? item.updated_at)}
                      </TableCell>
                      <TableCell className="pr-5 text-right">{rowMenu(item, section)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            ))}
          </Table>
        </div>
        <ul className="md:hidden" aria-label={label}>
          {groups.map((group) => (
            <Fragment key={group.id}>
              <li className="border-b bg-muted/50 px-4 py-2 text-sm">
                <span className="font-semibold text-foreground">{group.name || t("group.noCategory")}</span>{" "}
                <span className="text-xs text-muted-foreground tabular-nums">{groupSummary(group)}</span>
              </li>
              {group.items.map((item) => (
                <li key={item.inventory_id} className="border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => openSheet(item)}
                    className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-4 py-3 text-left outline-none focus-visible:bg-muted"
                  >
                    <span className="row-span-2">{thumb(item)}</span>
                    <span className="truncate font-medium text-foreground">{item.name}</span>
                    <span className="text-right font-medium tabular-nums text-foreground">{item.amount}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {item.location ?? item.category?.name ?? t("group.noCategory")}
                    </span>
                    <span
                      className={cn(
                        "text-right text-xs",
                        item.condition === "malo"
                          ? "font-medium text-destructive"
                          : item.condition === "regular"
                            ? cn("font-medium", WARN_TEXT)
                            : "text-muted-foreground",
                      )}
                    >
                      {tCond(item.condition)}
                    </span>
                  </button>
                </li>
              ))}
            </Fragment>
          ))}
        </ul>
      </>
    );
  };

  const sectionBlock = (section: InventoryOverviewSection) => {
    const items = filterItems(section.items, filters);
    const headingId = `inv-sec-${section.club_section_id}`;
    const sectionAttention = attentionItems(section.counts);
    let inner: ReactNode;
    if (section.counts.items === 0 || section.items.length === 0) {
      inner = (
        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center" data-slot="section-empty">
          <Package className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium">{t("section.emptyTitle", { section: section.club_type_name })}</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {canCreate ? t("section.emptyTextCreate") : t("section.emptyText")}
          </p>
        </div>
      );
    } else if (items.length === 0) {
      inner = <p className="px-5 py-6 text-sm text-muted-foreground">{t("section.filtered")}</p>;
    } else {
      inner = sectionTable(section, items);
    }
    return (
      <section key={section.club_section_id} aria-labelledby={headingId} className="scroll-mt-20 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id={headingId}
            tabIndex={-1}
            className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground outline-none"
          >
            <SectionLogo clubTypeName={section.club_type_name} size={20} />
            <span>{section.club_type_name}</span>
            <span className="font-normal text-muted-foreground tabular-nums">
              {t("section.meta", { count: section.counts.items })}
              {sectionAttention > 0 ? t("section.metaAttention", { count: sectionAttention }) : null}
            </span>
          </h2>
          {canCreate ? (
            <Button asChild variant="secondary" size="sm">
              <Link
                href={inventoryNewHref(club.club_id, section.club_section_id)}
                scroll={false}
                aria-label={t("section.newIn", { section: section.club_type_name })}
              >
                <Plus data-icon="inline-start" aria-hidden="true" />
                {t("section.new")}
              </Link>
            </Button>
          ) : null}
        </div>
        <DataTableShell>{inner}</DataTableShell>
      </section>
    );
  };

  const openedTarget: DeleteInventoryTarget | null = deleteRequest
    ? {
        inventory_id: deleteRequest.item.inventory_id,
        name: deleteRequest.item.name,
        amount: deleteRequest.item.amount,
        value: itemValue(deleteRequest.item),
      }
    : null;

  return (
    <TooltipProvider>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{ label: tl("breadcrumb"), href: INVENTORY_HREF }, { label: club.name }]}
          title={club.name}
          titleTrailing={<ClubSectionsLogos sections={sections} size={24} fixedSlots={false} />}
          description={club.local_field.name}
          actions={registerAction}
        />

        {readOnly ? (
          <QuietNote icon={Eye}>
            {t.rich("readOnly", { b: (chunks) => <b className="font-semibold text-foreground">{chunks}</b> })}
          </QuietNote>
        ) : null}

        <dl
          role="group"
          aria-label={t("summary.label")}
          className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border sm:grid-cols-3 lg:grid-cols-6"
        >
          {summaryCells.map(([label, value, warn]) => (
            <div key={label} className="flex flex-col gap-0.5 bg-card px-4 py-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className={cn("text-lg font-semibold tabular-nums text-foreground", warn && WARN_TEXT)}>{value}</dd>
            </div>
          ))}
        </dl>

        {filterBar}

        {filtered ? (
          <p className="text-sm text-muted-foreground" data-slot="filtered-line">
            {t("filters.matching", { count: matching })}{" "}
            <button
              type="button"
              className="font-medium text-primary underline-offset-4 hover:underline"
              onClick={clearFilters}
            >
              {t("filters.clear")}
            </button>
          </p>
        ) : null}

        <div className="space-y-8">{sections.map(sectionBlock)}</div>

        {canUpdate ? <QuietNote icon={Info}>{t("footer")}</QuietNote> : null}
      </div>

      <InventoryItemSheet
        item={opened?.item ?? null}
        clubName={club.name}
        sectionName={opened?.section.club_type_name ?? ""}
        canUpdate={canUpdate}
        canDelete={canDelete}
        categoryNames={categoryNames}
        editHref={
          opened && canUpdate
            ? inventoryEditHref(opened.item.inventory_id, club.club_id, opened.section.club_section_id)
            : null
        }
        focusHistory={focusHistory}
        onOpenChange={(next) => {
          if (!next) {
            setOpenItem(null);
            setFocusHistory(false);
          }
        }}
        onDelete={() =>
          opened &&
          setDeleteRequest({ item: opened.item, sectionName: opened.section.club_type_name, origin: "sheet" })
        }
      />

      <DeleteInventoryDialog
        open={deleteRequest !== null}
        onOpenChange={(next) => {
          if (!next) setDeleteRequest(null);
        }}
        item={openedTarget}
        clubName={club.name}
        sectionName={deleteRequest?.sectionName ?? ""}
        origin={deleteRequest?.origin ?? "row"}
        onSuccess={() => {
          if (deleteRequest && openItem === deleteRequest.item.inventory_id) setOpenItem(null);
          router.refresh();
        }}
      />
    </TooltipProvider>
  );
}
