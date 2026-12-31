"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Filter, Library, MapPin, RotateCcw, Search, Tag, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { InlineNotice } from "@/components/shared/inline-notice";
import { PageHeader } from "@/components/shared/page-header";
import { Segmented } from "@/components/shared/segmented";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import {
  RESOURCE_TYPES,
  SCOPE_LEVELS,
  getResourcesSummary,
  listResourceCategories,
  listResourceTrash,
  listResources,
  restoreResource,
  type ClubTypeRef,
  type ResourceCategory,
  type ResourceItem,
  type ResourcePage,
  type ResourceSort,
  type ResourceTrashItem,
  type ResourceType,
  type ResourcesSummary,
  type ScopeLevel,
} from "@/lib/api/resources";
import type { ResourcesAccess, ResourcesViewer } from "@/lib/resources/page-data";
import { categoryNameOf, clubTypeOf } from "@/lib/resources/resource-display";
import {
  DEFAULT_RESOURCE_FILTERS,
  RESOURCE_PAGE_SIZE,
  SEARCH_MAX,
  filtersKey,
  filtersToUrl,
  hasActiveFilters,
  parseResourceParam,
  toListQuery,
  type ClubTypeFilter,
  type ResourceFilters,
  type ResourceView,
} from "@/lib/resources/resource-query";
import { cn } from "@/lib/utils";
import { CategoriesSheet } from "./categories-sheet";
import { ReadOnlyLine, TypeIcon, TypeTile, useResourceWords } from "./resource-bits";
import { ResourceSheet } from "./resource-sheet";
import { useUrlParams } from "./use-url-params";

const DEBOUNCE_MS = 300;
const ANY = "any";
const ROW_GRID =
  "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 md:grid-cols-[auto_minmax(0,1fr)_12rem_10rem_7rem]";
const TRASH_GRID =
  "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 md:grid-cols-[auto_minmax(0,1fr)_14rem_auto]";
const ROW_BUTTON =
  "w-full rounded-lg px-2 py-2.5 text-left outline-none hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current=true]:bg-muted";

type Row = ResourceItem | ResourceTrashItem;

/**
 * Recursos (contract §5.3, mockup `v3.js:736-833`): «Publicados» and
 * «Eliminados» in one list with a side sheet per resource and the categories
 * sheet. Filters, view and sheets live in the URL.
 */
export function ResourcesView({
  initialList,
  initialError,
  initialSummary,
  initialFilters,
  initialView,
  initialCategories,
  categoriesFailed: initialCategoriesFailed,
  clubTypes,
  access,
  viewer,
}: {
  initialList: ResourcePage<Row> | null;
  initialError: ErrorStateFromError | null;
  /** Unfiltered: the finding line and the view counts. */
  initialSummary: ResourcesSummary | null;
  initialFilters: ResourceFilters;
  initialView: ResourceView;
  initialCategories: ResourceCategory[];
  categoriesFailed: boolean;
  clubTypes: ClubTypeRef[];
  access: ResourcesAccess;
  viewer: ResourcesViewer;
}) {
  const t = useTranslations("ops.resources");
  const words = useResourceWords();
  const { params, write } = useUrlParams();

  const [filters, setFilters] = useState(initialFilters);
  const [view, setView] = useState(initialView);
  const [search, setSearch] = useState(initialFilters.search);
  const [list, setList] = useState(initialList);
  const [failure, setFailure] = useState(initialError);
  const [fetching, setFetching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const [loadedKey, setLoadedKey] = useState(() => filtersKey(initialFilters, initialView));
  const [summary, setSummary] = useState(initialSummary);
  const [chipSummary, setChipSummary] = useState(initialSummary);
  const [categories, setCategories] = useState(initialCategories);
  const [categoriesFailed, setCategoriesFailed] = useState(initialCategoriesFailed);
  const [restoring, setRestoring] = useState<string | null>(null);
  const request = useRef(0);

  // A new server render (after an upload or a refresh) replaces what the client holds.
  const [seenInitial, setSeenInitial] = useState(initialList);
  if (initialList !== seenInitial) {
    setSeenInitial(initialList);
    setList(initialList);
    setFailure(initialError);
    setFilters(initialFilters);
    setView(initialView);
    setSearch(initialFilters.search);
    setSummary(initialSummary);
    setChipSummary(initialSummary);
    setCategories(initialCategories);
    setLoadedKey(filtersKey(initialFilters, initialView));
  }

  const fetchPage = useCallback(
    (next: ResourceFilters, nextView: ResourceView, page = 1, limit = RESOURCE_PAGE_SIZE) => {
      const query = { ...toListQuery(next, nextView, page), limit };
      return nextView === "deleted" ? listResourceTrash(query) : listResources(query);
    },
    [],
  );

  const key = filtersKey(filters, view);
  useEffect(() => {
    if (key === loadedKey) return;
    const id = ++request.current;
    setFetching(true);
    const chips =
      view === "published" && hasActiveFilters({ ...filters, type: null }, view)
        ? getResourcesSummary(toListQuery(filters, view)).catch(() => null)
        : Promise.resolve(summary);
    Promise.all([fetchPage(filters, view), chips])
      .then(([next, nextChips]) => {
        if (id !== request.current) return;
        setLoadedKey(key);
        setList(next);
        setChipSummary(nextChips);
        setFailure(null);
        setMoreFailed(false);
      })
      .catch((error: unknown) => {
        if (id === request.current) setFailure(errorStateFromError(error));
      })
      .finally(() => {
        if (id === request.current) setFetching(false);
      });
  }, [filters, view, key, loadedKey, fetchPage, summary]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const value = search.trim().slice(0, SEARCH_MAX);
      setFilters((current) => (current.search === value ? current : { ...current, search: value }));
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const current = new URLSearchParams(window.location.search).get("search") ?? "";
    if (current !== filters.search) write({ search: filters.search || null });
  }, [filters.search, write]);

  const updateFilters = useCallback(
    (patch: Partial<ResourceFilters>) => {
      const next = { ...filters, ...patch };
      setFilters(next);
      write(filtersToUrl(next));
    },
    [filters, write],
  );

  function changeView(next: ResourceView) {
    setView(next);
    write({ view: next === "deleted" ? "deleted" : null, resource: null });
  }

  function clearFilters() {
    setSearch("");
    const next = { ...DEFAULT_RESOURCE_FILTERS, sort: filters.sort };
    setFilters(next);
    write(filtersToUrl(next));
  }

  /** After a change: reload what is listed, the counts and the categories. */
  const refresh = useCallback(() => {
    const loaded = Math.min(100, Math.max(RESOURCE_PAGE_SIZE, list?.items.length ?? 0));
    const id = ++request.current;
    fetchPage(filters, view, 1, loaded)
      .then((next) => {
        if (id === request.current) setList(next);
      })
      .catch(() => undefined);
    getResourcesSummary({})
      .then((next) => {
        setSummary(next);
        if (!hasActiveFilters({ ...filters, type: null }, "published")) setChipSummary(next);
      })
      .catch(() => undefined);
    listResourceCategories({ includeInactive: access.categories.update, with_counts: true })
      .then((next) => {
        setCategories(next);
        setCategoriesFailed(false);
      })
      .catch(() => undefined);
  }, [access.categories.update, fetchPage, filters, list?.items.length, view]);

  async function loadMore() {
    if (!list) return;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const next = await fetchPage(filters, view, list.meta.page + 1);
      setList((current) =>
        current
          ? {
              items: [
                ...current.items,
                ...next.items.filter((item) => !current.items.some((row) => row.resource_id === item.resource_id)),
              ],
              meta: next.meta,
            }
          : next,
      );
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }

  async function restoreRow(row: ResourceTrashItem) {
    setRestoring(row.resource_id);
    try {
      await restoreResource(row.resource_id);
      toast.success(t("list.restored", { title: row.title }));
      refresh();
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : t("list.restoreFailed"));
    } finally {
      setRestoring(null);
    }
  }

  const items = useMemo(() => list?.items ?? [], [list]);
  const order = useMemo(() => items.map((item) => item.resource_id), [items]);
  const resourceId = parseResourceParam(params.get("resource"));
  const categoriesOpen = params.get("sheet") === "categories";

  const openResource = useCallback(
    (id: string | null) => write({ resource: id, sheet: null }, id && resourceId === null ? "push" : "replace"),
    [write, resourceId],
  );
  const navigation = useQueueNavigation(order, resourceId, openResource);
  const openRow = items.find((item) => item.resource_id === resourceId);

  // ─── Header and finding ──────────────────────────────────────────────────
  const anchor = viewer.anchor ?? t("context.yourTerritory");
  const context = (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="flex items-center gap-1.5 font-medium text-foreground">
        <MapPin aria-hidden className="size-3.5 text-muted-foreground" />
        {viewer.tier === "all" ? t("list.wholeSystem") : viewer.tier === "open" ? t("context.openPlace") : anchor}
      </span>
      <span>{t(`context.${viewer.tier}`)}</span>
    </span>
  );

  const header = (
    <PageHeader
      title={t("title")}
      description={context}
      actions={
        <>
          {access.categories.read ? (
            <Button type="button" variant="outline" onClick={() => write({ sheet: "categories", resource: null }, "push")}>
              <Tag aria-hidden />
              {t("actions.categories")}
            </Button>
          ) : null}
          {access.canCreate ? (
            <Button asChild>
              <Link href="/dashboard/resources/new">
                <Upload aria-hidden />
                {t("actions.upload")}
              </Link>
            </Button>
          ) : null}
        </>
      }
    />
  );

  let finding: React.ReactNode = null;
  if (view === "deleted") {
    if (items.length > 0 || filters.search)
      finding = t.rich("finding.trash", { b: (chunks) => <b className="font-semibold">{chunks}</b> });
  } else if (summary && summary.published > 0) {
    const parts = [t("finding.published", { count: summary.published, n: words.n(summary.published) })];
    if (access.canUpdate && viewer.tier !== "open") {
      parts.push(
        viewer.tier === "all"
          ? t("finding.canChange", { count: summary.published_by_my_territory, n: words.n(summary.published_by_my_territory) })
          : t("finding.byTerritory", { n: words.n(summary.published_by_my_territory), anchor }),
      );
    }
    if (summary.new_30d > 0) parts.push(t("finding.new30d", { count: summary.new_30d, n: words.n(summary.new_30d) }));
    finding = parts.join(" · ");
  }

  // ─── Toolbar ─────────────────────────────────────────────────────────────
  const chipCount = (type: ResourceType | null) => {
    if (!chipSummary) return null;
    if (!type) return Object.values(chipSummary.by_type).reduce((sum, value) => sum + value, 0);
    return chipSummary.by_type[type] ?? 0;
  };
  const chipLabel = (label: string, count: number | null) => (count === null ? label : `${label} ${words.n(count)}`);

  const searchBox = (
    <div className="flex w-full flex-col gap-1.5 sm:w-64">
      <Label htmlFor="resources-search">{t("toolbar.search")}</Label>
      <InputGroup>
        <InputGroupAddon>
          <Search className="size-4" aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          id="resources-search"
          type="search"
          maxLength={SEARCH_MAX}
          placeholder={t("toolbar.searchPlaceholder")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </InputGroup>
    </div>
  );

  const toolbar =
    view === "deleted" ? (
      <div className="flex flex-wrap items-end gap-3">{searchBox}</div>
    ) : (
      <div className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          {searchBox}
          <div className="flex max-w-full flex-col gap-1.5">
            <span id="resources-type" className="text-sm leading-none font-medium">
              {t("toolbar.type")}
            </span>
            <Segmented<ResourceType | "all">
              labelledBy="resources-type"
              value={filters.type ?? "all"}
              onChange={(value) => updateFilters({ type: value === "all" ? null : value })}
              className="flex-wrap"
              options={[
                { value: "all", label: chipLabel(t("typesPlural.all"), chipCount(null)) },
                ...RESOURCE_TYPES.map((type) => ({
                  value: type,
                  label: chipLabel(t(`typesPlural.${type}`), chipCount(type)),
                  icon: <TypeIcon type={type} className="size-3.5" />,
                })),
              ]}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <FilterSelect
            id="resources-category"
            label={t("toolbar.category")}
            value={filters.category ? String(filters.category) : ANY}
            onChange={(value) => updateFilters({ category: value === ANY ? null : Number(value) })}
            options={[
              { value: ANY, label: t("toolbar.categoryAll") },
              ...categories
                .filter((category) => category.active || category.resource_category_id === filters.category)
                .map((category) => ({ value: String(category.resource_category_id), label: category.name })),
            ]}
          />
          <FilterSelect
            id="resources-scope"
            label={t("toolbar.scope")}
            value={filters.scope ?? ANY}
            onChange={(value) => updateFilters({ scope: value === ANY ? null : (value as ScopeLevel) })}
            options={[
              { value: ANY, label: t("toolbar.any") },
              ...SCOPE_LEVELS.map((level) => ({ value: level, label: t(`levels.${level}`) })),
            ]}
          />
          <FilterSelect
            id="resources-club-type"
            label={t("toolbar.clubType")}
            value={String(filters.clubType)}
            onChange={(value) =>
              updateFilters({ clubType: (value === ANY || value === "none" ? value : Number(value)) as ClubTypeFilter })
            }
            options={[
              { value: ANY, label: t("toolbar.any") },
              { value: "none", label: t("list.allClubs") },
              ...clubTypes.map((clubType) => ({ value: String(clubType.club_type_id), label: clubType.name })),
            ]}
          />
          <FilterSelect
            id="resources-sort"
            label={t("toolbar.sort")}
            value={filters.sort}
            onChange={(value) => updateFilters({ sort: value as ResourceSort })}
            options={[
              { value: "recent", label: t("toolbar.sortRecent") },
              { value: "name", label: t("toolbar.sortName") },
              { value: "size", label: t("toolbar.sortSize") },
            ]}
          />
        </div>
      </div>
    );

  // ─── List ────────────────────────────────────────────────────────────────
  const filtered = hasActiveFilters(filters, view);
  const total = list?.meta.total ?? items.length;
  const left = Math.max(0, total - items.length);
  const published = summary?.published ?? null;

  const viewSwitch = access.restore ? (
    <Segmented<ResourceView>
      label={t("list.view")}
      value={view}
      onChange={changeView}
      options={[
        { value: "published", label: chipLabel(t("list.viewPublished"), published) },
        { value: "deleted", label: chipLabel(t("list.viewDeleted"), summary?.deleted ?? null) },
      ]}
    />
  ) : (
    <h2 className="text-base font-semibold tracking-tight text-foreground">
      {t("list.library")}{" "}
      <span className="font-normal text-muted-foreground tabular-nums">
        {published !== null && published !== total
          ? t("list.libraryOf", { shown: words.n(total), total: words.n(published) })
          : words.n(total)}
      </span>
    </h2>
  );

  let body: React.ReactNode;
  if (failure && !list) {
    body = <ErrorState kind={failure.kind} detail={failure.detail} variant="inline" title={t("list.errorTitle")} retry />;
  } else if (items.length === 0) {
    body = filtered ? (
      <EmptyState
        icon={Filter}
        variant="no-results"
        title={view === "deleted" ? t("list.emptyTrashFilteredTitle") : t("list.emptyFilteredTitle")}
        description={view === "deleted" ? t("list.emptyTrashFilteredText") : t("list.emptyFilteredText")}
      >
        <Button type="button" variant="outline" onClick={clearFilters}>
          {t("list.clearFilters")}
        </Button>
      </EmptyState>
    ) : view === "deleted" ? (
      <EmptyState icon={RotateCcw} title={t("list.emptyTrashTitle")} description={t("list.emptyTrashText")} />
    ) : (
      <EmptyState
        icon={Library}
        title={t("list.emptyTitle")}
        description={access.canCreate ? t("list.emptyCreator") : t("list.emptyReader")}
      >
        {access.canCreate ? (
          <Button asChild>
            <Link href="/dashboard/resources/new">
              <Upload aria-hidden />
              {t("actions.upload")}
            </Link>
          </Button>
        ) : null}
      </EmptyState>
    );
  } else {
    body = (
      <>
        <div
          aria-hidden
          className={cn(
            view === "deleted" ? TRASH_GRID : ROW_GRID,
            "hidden border-b px-4 py-2 text-xs text-muted-foreground md:grid",
          )}
        >
          <span className="w-8" />
          <span>{t("list.colResource")}</span>
          <span>{t("list.colScope")}</span>
          {view === "deleted" ? (
            <span />
          ) : (
            <>
              <span>{t("list.colClubType")}</span>
              <span className="text-right">{t("list.colUploaded")}</span>
            </>
          )}
        </div>
        {failure ? (
          <div className="px-4 pt-3">
            <InlineNotice>{t("list.refreshError")}</InlineNotice>
          </div>
        ) : null}
        <ul aria-busy={fetching} className={cn("px-2 py-2", fetching && "opacity-60")}>
          {items.map((item) =>
            view === "deleted" ? (
              <TrashRow
                key={item.resource_id}
                row={item as ResourceTrashItem}
                current={item.resource_id === resourceId}
                restoring={restoring === item.resource_id}
                onOpen={() => openResource(item.resource_id)}
                onRestore={() => void restoreRow(item as ResourceTrashItem)}
              />
            ) : (
              <ResourceRow
                key={item.resource_id}
                row={item}
                current={item.resource_id === resourceId}
                category={categoryNameOf(item, categories) ?? t("list.noCategory")}
                clubType={clubTypeOf(item, clubTypes)?.name || null}
                onOpen={() => openResource(item.resource_id)}
              />
            ),
          )}
          {left > 0 ? (
            <li className="px-2 pt-2">
              <Button type="button" variant="ghost" loading={loadingMore} onClick={() => void loadMore()}>
                <ChevronDown aria-hidden />
                {t("list.more", { count: Math.min(left, RESOURCE_PAGE_SIZE), n: words.n(Math.min(left, RESOURCE_PAGE_SIZE)) })}
                <span className="font-normal text-muted-foreground">· {t("list.remaining", { n: words.n(left) })}</span>
              </Button>
              {moreFailed ? (
                <p role="alert" className="px-3 text-sm text-destructive">
                  {t("list.moreError")}
                </p>
              ) : null}
            </li>
          ) : null}
        </ul>
      </>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      {finding ? <p className="text-sm text-foreground">{finding}</p> : null}
      {!access.canUpdate ? <ReadOnlyLine>{t("readOnly.roleReads")}</ReadOnlyLine> : null}
      {toolbar}
      <section aria-label={view === "deleted" ? t("list.viewDeleted") : t("list.library")} className="rounded-xl bg-card shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          {viewSwitch}
          {items.length > 0 ? (
            <p aria-hidden className="hidden text-xs text-muted-foreground sm:block">
              {t("list.keysHint")}
            </p>
          ) : null}
        </div>
        {body}
      </section>

      <ResourceSheet
        resourceId={resourceId}
        canRestoreHint={openRow && "can_restore" in openRow ? openRow.can_restore : undefined}
        onClose={() => write({ resource: null })}
        navigation={navigation}
        access={access}
        categories={categories}
        clubTypes={clubTypes}
        onChanged={refresh}
      />
      {access.categories.read ? (
        <CategoriesSheet
          open={categoriesOpen}
          onClose={() => write({ sheet: null })}
          categories={categories}
          failed={categoriesFailed}
          onRetry={refresh}
          rights={access.categories}
          canUpload={access.canCreate}
          onChanged={refresh}
          onFilterBy={(categoryId) => {
            const next = { ...DEFAULT_RESOURCE_FILTERS, category: categoryId };
            setSearch("");
            setFilters(next);
            setView("published");
            write({ ...filtersToUrl(next), view: null, sheet: null });
          }}
        />
      ) : null}
    </div>
  );
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="flex w-full flex-col gap-1.5 sm:w-48">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function ScopeCell({ row }: { row: Row }) {
  const t = useTranslations("ops.resources");
  const words = useResourceWords();
  return (
    <span className="hidden min-w-0 flex-col md:flex">
      <span className="truncate text-sm text-foreground">{words.scopeName(row)}</span>
      <span className="truncate text-xs text-muted-foreground">{t(`levels.${row.scope_level}`)}</span>
    </span>
  );
}

function ResourceRow({
  row,
  current,
  category,
  clubType,
  onOpen,
}: {
  row: ResourceItem;
  current: boolean;
  category: string;
  clubType: string | null;
  onOpen: () => void;
}) {
  const t = useTranslations("ops.resources");
  const words = useResourceWords();
  return (
    <li>
      <button type="button" aria-current={current} onClick={onOpen} className={cn(ROW_GRID, ROW_BUTTON)}>
        <TypeTile type={row.resource_type} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-foreground">{row.title}</span>
          <span className="block truncate text-xs text-muted-foreground">
            <span className="tabular-nums">{words.meta(row)}</span> · {category}
          </span>
        </span>
        <ScopeCell row={row} />
        <span className={cn("hidden truncate text-sm md:block", clubType ? "text-foreground" : "text-muted-foreground")}>
          {clubType ?? t("list.allClubs")}
        </span>
        <span className="flex flex-col items-end leading-tight">
          <span className="text-sm font-medium text-foreground tabular-nums">{words.shortDate(row.created_at)}</span>
          <span className="max-w-28 truncate text-xs text-muted-foreground">{row.uploaded_by_user?.name ?? ""}</span>
        </span>
      </button>
    </li>
  );
}

function TrashRow({
  row,
  current,
  restoring,
  onOpen,
  onRestore,
}: {
  row: ResourceTrashItem;
  current: boolean;
  restoring: boolean;
  onOpen: () => void;
  onRestore: () => void;
}) {
  const t = useTranslations("ops.resources.list");
  const words = useResourceWords();
  const date = words.shortDate(row.deleted_at);
  return (
    <li className={cn(TRASH_GRID, "rounded-lg pr-2", current && "bg-muted")}>
      <button
        type="button"
        aria-current={current}
        onClick={onOpen}
        className={cn(
          "col-span-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 md:col-span-3 md:grid-cols-[auto_minmax(0,1fr)_14rem]",
          ROW_BUTTON,
          "aria-[current=true]:bg-transparent",
        )}
      >
        <TypeTile type={row.resource_type} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-foreground">{row.title}</span>
          <span className="block truncate text-xs text-muted-foreground tabular-nums">
            {row.deleted_by_user ? t("deletedBy", { name: row.deleted_by_user.name, date }) : t("deletedUnknown", { date })}
          </span>
        </span>
        <ScopeCell row={row} />
      </button>
      {row.can_restore ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={restoring}
          aria-label={t("restoreLabel", { title: row.title })}
          onClick={onRestore}
        >
          <RotateCcw aria-hidden />
          {t("restore")}
        </Button>
      ) : (
        <span />
      )}
    </li>
  );
}
