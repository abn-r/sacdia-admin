"use client";

import * as React from "react";

import { ArrowLeft, ChevronRight, Pencil, Plus, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { CatalogPageHeader } from "@/components/catalogs/catalog-page-header";
import { ChurchFormDialog } from "@/components/catalogs/churches/church-form-dialog";
import { DistrictFormDialog } from "@/components/catalogs/districts/district-form-dialog";
import { LocalFieldFormDialog } from "@/components/catalogs/local-fields/local-field-form-dialog";
import { UnionFormDialog } from "@/components/catalogs/unions/union-form-dialog";
import { Button } from "@/components/ui/button";
import { deleteChurchAction, reactivateChurchAction } from "@/lib/catalogs/churches/actions";
import type { AdminChurch } from "@/lib/catalogs/churches/types";
import type { AdminCountry } from "@/lib/catalogs/countries/types";
import { deleteDistrictAction, reactivateDistrictAction } from "@/lib/catalogs/districts/actions";
import type { AdminDistrict } from "@/lib/catalogs/districts/types";
import type { AdminDivision } from "@/lib/catalogs/divisions/types";
import { timezoneReadableName } from "@/lib/catalogs/local-fields/timezones";
import {
  deleteLocalFieldAction,
  reactivateLocalFieldAction,
} from "@/lib/catalogs/local-fields/actions";
import type { AdminLocalField } from "@/lib/catalogs/local-fields/types";
import type { CatalogConflict } from "@/lib/catalogs/conflict";
import { deleteUnionAction, reactivateUnionAction } from "@/lib/catalogs/unions/actions";
import type { AdminUnion } from "@/lib/catalogs/unions/types";
import { cn } from "@/lib/utils";

import {
  BlockedDialog,
  DeactivateDialog,
  ParentInactiveDialog,
} from "./territory-status-dialogs";
import {
  EMPTY_SELECTION,
  LEVELS,
  activeChildren,
  buildTerritory,
  compareRows,
  deepestIndex,
  hasSelectionParams,
  levelIndex,
  pathTo,
  resolveSelection,
  rowsUnder,
  selectionFromParams,
  selectionQuery,
  type Level,
  type Selection,
  type TerritoryRow,
  type TerritoryTranslator,
} from "./territory-model";

export type LevelCapabilities = { create: boolean; update: boolean; delete: boolean };
export type TerritoryCapabilities = Record<Level, LevelCapabilities>;

export type TerritoryPageClientProps = {
  unions: AdminUnion[];
  localFields: AdminLocalField[];
  districts: AdminDistrict[];
  churches: AdminChurch[];
  countries: AdminCountry[];
  divisions: AdminDivision[];
  capabilities: TerritoryCapabilities;
};

type ActionResult = { ok?: boolean; error?: string; conflict?: CatalogConflict };

const DEACTIVATE: Record<Level, (id: number) => Promise<ActionResult>> = {
  unions: deleteUnionAction,
  localFields: deleteLocalFieldAction,
  districts: deleteDistrictAction,
  churches: deleteChurchAction,
};

const REACTIVATE: Record<Level, (id: number) => Promise<ActionResult>> = {
  unions: reactivateUnionAction,
  localFields: reactivateLocalFieldAction,
  districts: reactivateDistrictAction,
  churches: reactivateChurchAction,
};

/** Which level a blocked-deactivation code belongs to. */
const BLOCK_CODE_LEVEL: Record<string, Level> = {
  ADMIN_UNION_HAS_ACTIVE_LOCAL_FIELDS: "unions",
  ADMIN_LOCAL_FIELD_HAS_ACTIVE_DISTRICTS: "localFields",
  ADMIN_DISTRICT_HAS_ACTIVE_CHURCHES: "districts",
  ADMIN_CHURCH_HAS_ACTIVE_CLUBS: "churches",
};

/** Level of an inactive parent as the API names it. */
const PARENT_LEVEL: Record<string, Level> = {
  unions: "unions",
  local_fields: "localFields",
  districts: "districts",
};

const PHONE_QUERY = "(max-width: 900px)";

/** How many columns fit, by the width of the columns area (not the viewport). */
type ColumnsMode = "four" | "two" | "one";
const FOUR_COLUMNS_MIN = 720;
const TWO_COLUMNS_MIN = 400;

export function columnsModeFor(width: number): ColumnsMode {
  if (width >= FOUR_COLUMNS_MIN) return "four";
  if (width >= TWO_COLUMNS_MIN) return "two";
  return "one";
}

type FormState =
  | { level: Level; mode: "create"; parentId: number | null }
  | { level: Level; mode: "edit"; id: number; reactivate?: boolean };

type BlockedState = { level: Level; id: number; count: number | undefined };
type ParentInactiveState = { level: Level; id: number; parentName: string | undefined };

function isPhone(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(PHONE_QUERY).matches
    : false;
}

/** The mode of the columns area; until it is measured, the viewport decides. */
function useColumnsMode(ref: React.RefObject<HTMLElement | null>): ColumnsMode {
  const [mode, setMode] = React.useState<ColumnsMode>(() => (isPhone() ? "one" : "four"));
  React.useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const apply = (width: number) => {
      if (width > 0) setMode(columnsModeFor(width));
    };
    apply(node.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry) apply(entry.contentRect.width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return mode;
}

export function TerritoryPageClient({
  unions,
  localFields,
  districts,
  churches,
  countries,
  divisions,
  capabilities,
}: TerritoryPageClientProps) {
  const t = useTranslations("catalogs.territory") as unknown as TerritoryTranslator;
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const territory = React.useMemo(
    () => buildTerritory({ unions, localFields, districts, churches, countries }),
    [unions, localFields, districts, churches, countries],
  );
  const collator = React.useMemo(() => new Intl.Collator(locale), [locale]);
  const sorter = React.useMemo(() => compareRows(collator), [collator]);

  // The selection lives in state (instant) and is mirrored to the URL.
  const initial = React.useMemo<{ selection: Selection; showInactive: boolean[] }>(() => {
    const params = searchParams ?? new URLSearchParams();
    let selection = selectionFromParams(territory, params);
    if (!selection && !hasSelectionParams(params)) {
      const first = territory.rows.unions.filter((row) => row.active).sort(sorter)[0];
      selection = first ? pathTo(territory, "unions", first.id) : EMPTY_SELECTION;
    }
    selection ??= EMPTY_SELECTION;
    const showInactive = LEVELS.map((level, index) => {
      const id = selection![index];
      return id != null && territory.byId[level].get(id)?.active === false;
    });
    return { selection, showInactive };
    // Only the first render reads the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [picked, setPicked] = React.useState<Selection>(initial.selection);
  const [showInactive, setShowInactive] = React.useState<boolean[]>(initial.showInactive);
  const selection = React.useMemo(
    () => resolveSelection(territory, picked, showInactive),
    [territory, picked, showInactive],
  );

  const lastQuery = React.useRef(selectionQuery(initial.selection));
  React.useEffect(() => {
    const query = selectionQuery(selection);
    if (query === lastQuery.current) return;
    lastQuery.current = query;
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [selection, pathname, router]);

  const columnsRef = React.useRef<HTMLDivElement>(null);
  const mode = useColumnsMode(columnsRef);

  const deepest = deepestIndex(selection);
  const currentColumn = Math.min(deepest + 1, LEVELS.length - 1);
  // The first column on screen: all four from 0; two show the deepest pick and
  // its children; one shows the children of the deepest pick.
  const firstVisible =
    mode === "four" ? 0 : mode === "two" ? Math.min(Math.max(deepest, 0), LEVELS.length - 2) : currentColumn;
  const lastVisible = mode === "four" ? LEVELS.length - 1 : mode === "two" ? firstVisible + 1 : firstVisible;

  // Focus: on a phone the picked level is replaced by the next one, so focus follows.
  /** Selectors tried in order; the first node found takes focus after the next render. */
  const pendingFocus = React.useRef<string[] | null>(null);
  React.useEffect(() => {
    const targets = pendingFocus.current;
    if (!targets) return;
    pendingFocus.current = null;
    for (const target of targets) {
      const node = document.querySelector<HTMLElement>(target);
      if (node) {
        node.focus({ preventScroll: true });
        return;
      }
    }
  }, [selection]);

  // Each column scrolls inside itself: bring its picked row into view (no animation).
  React.useEffect(() => {
    const root = columnsRef.current;
    if (!root) return;
    root.querySelectorAll<HTMLElement>("ul").forEach((list) => {
      const row = list.querySelector<HTMLElement>('button[aria-pressed="true"]');
      if (!row || list.clientHeight === 0) return;
      const top = row.offsetTop - list.offsetTop;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (top + row.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = top + row.offsetHeight - list.clientHeight;
      }
    });
  }, [mode, firstVisible]);

  const pickRow = (row: TerritoryRow) => {
    const index = levelIndex(row.level);
    const next = pathTo(territory, row.level, row.id);
    if (index < LEVELS.length - 1 && mode === "one") {
      const next = `[data-column="${LEVELS[index + 1]}"]`;
      pendingFocus.current = [`${next} li button`, `${next} [data-back]`];
    }
    setPicked(next);
  };

  /** Clears the selection from level `from` down, so the columns move one level up. */
  const goUp = (from: number) => {
    const next: Selection = [...selection] as Selection;
    for (let k = from; k < LEVELS.length; k++) next[k] = null;
    const previous = `[data-column="${LEVELS[firstVisible - 1]}"]`;
    pendingFocus.current = [`${previous} li button[aria-pressed="true"]`, `${previous} li button`];
    setPicked(next);
  };

  const toggleInactive = (index: number) => {
    // Showing or hiding rows never changes what is selected: commit the
    // selection as it stands so a row picked earlier does not come back.
    setPicked(selection);
    pendingFocus.current = [`[data-inactive-toggle="${LEVELS[index]}"]`];
    setShowInactive((current) => current.map((value, i) => (i === index ? !value : value)));
  };

  // ── dialogs ────────────────────────────────────────────────────────────────
  const [form, setForm] = React.useState<FormState | null>(null);
  const [deactivating, setDeactivating] = React.useState<{ level: Level; id: number } | null>(null);
  const [pending, setPending] = React.useState(false);
  const [blocked, setBlocked] = React.useState<BlockedState | null>(null);
  const [parentInactive, setParentInactive] = React.useState<ParentInactiveState | null>(null);

  const refresh = React.useCallback(() => router.refresh(), [router]);
  const rowOf = (level: Level, id: number) => territory.byId[level].get(id);

  const requestDeactivate = (row: TerritoryRow) => {
    const children = activeChildren(territory, row);
    const clubCount = row.level === "churches" ? (row.clubs ?? 0) : 0;
    const count = row.level === "churches" ? clubCount : children.length;
    if (count > 0) {
      setBlocked({ level: row.level, id: row.id, count });
      return;
    }
    setDeactivating({ level: row.level, id: row.id });
  };

  const showConflict = (row: TerritoryRow, conflict: CatalogConflict): boolean => {
    if (conflict.code === "ADMIN_CATALOG_PARENT_INACTIVE") {
      const parentLevel = conflict.parent ? PARENT_LEVEL[conflict.parent] : undefined;
      const parentRow =
        parentLevel && conflict.parentId != null ? rowOf(parentLevel, conflict.parentId) : undefined;
      const fallback = row.parentId != null ? rowOf(LEVELS[levelIndex(row.level) - 1]!, row.parentId) : undefined;
      setParentInactive({ level: row.level, id: row.id, parentName: (parentRow ?? fallback)?.name });
      return true;
    }
    const level = BLOCK_CODE_LEVEL[conflict.code];
    if (level) {
      setBlocked({ level: row.level, id: row.id, count: conflict.count ?? undefined });
      return true;
    }
    return false;
  };

  const confirmDeactivate = async () => {
    if (!deactivating) return;
    const row = rowOf(deactivating.level, deactivating.id);
    if (!row) return;
    setPending(true);
    const result = await DEACTIVATE[row.level](row.id);
    setPending(false);
    if (result.ok) {
      toast.success(t(`levels.${row.level}.deactivatedToast`, { name: row.name }));
      setDeactivating(null);
      refresh();
      return;
    }
    setDeactivating(null);
    if (result.conflict && showConflict(row, result.conflict)) return;
    toast.error(result.error ?? "");
  };

  const requestReactivate = async (row: TerritoryRow) => {
    const index = levelIndex(row.level);
    if (index > 0 && row.parentId != null) {
      const parent = rowOf(LEVELS[index - 1]!, row.parentId);
      if (parent && !parent.active) {
        setParentInactive({ level: row.level, id: row.id, parentName: parent.name });
        return;
      }
    }
    if (row.level === "localFields" && !row.timezone) {
      setForm({ level: "localFields", mode: "edit", id: row.id, reactivate: true });
      return;
    }
    setPending(true);
    const result = await REACTIVATE[row.level](row.id);
    setPending(false);
    if (result.ok) {
      toast.success(t(`levels.${row.level}.reactivatedToast`, { name: row.name }));
      refresh();
      return;
    }
    if (result.conflict && showConflict(row, result.conflict)) return;
    toast.error(result.error ?? "");
  };

  // ── derived numbers for the heading ───────────────────────────────────────
  const activeCount = (level: Level) => territory.rows[level].filter((row) => row.active).length;

  const levelLabel = (level: Level) => t(`levels.${level}.column`);

  // ── columns ────────────────────────────────────────────────────────────────
  const clubsText = (row: TerritoryRow) =>
    row.clubs === undefined ? "" : row.clubs > 0 ? t("clubs", { count: row.clubs }) : t("noClubs");

  const subline = (row: TerritoryRow): string => {
    if (!row.active) return t(`levels.${row.level}.inactive`);
    if (row.level === "unions") return [row.abbr, row.countryName].filter(Boolean).join(" · ");
    if (row.level === "localFields") return [row.abbr, clubsText(row)].filter(Boolean).join(" · ");
    if (row.level === "districts") return clubsText(row);
    return "";
  };

  const renderColumn = (level: Level, index: number) => {
    const parentRow =
      index > 0 && selection[index - 1] != null
        ? rowOf(LEVELS[index - 1]!, selection[index - 1]!)
        : undefined;
    const ready = index === 0 || parentRow !== undefined;
    const all = ready ? rowsUnder(territory, index, selection) : [];
    const list = all.filter((row) => row.active || showInactive[index]).sort(sorter);
    const inactiveCount = all.filter((row) => !row.active).length;
    const canCreate = capabilities[level].create && ready && (index === 0 || parentRow?.active === true);
    const visible = index >= firstVisible && index <= lastVisible;
    const first = index === firstVisible;
    const parentLevel = index > 0 ? LEVELS[index - 1]! : null;

    return (
      <section
        key={level}
        data-column={level}
        aria-label={levelLabel(level)}
        data-visible={visible}
        className={cn(
          "min-h-0 min-w-0 flex-col",
          visible ? "flex" : "hidden",
          !first && "border-l",
        )}
      >
        <header className="flex min-h-11 shrink-0 items-center gap-2 border-b py-1.5 pr-2 pl-3.5">
          {parentLevel && first && mode !== "four" ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              data-back
              className={cn(mode === "one" && "size-11")}
              aria-label={t("back", { level: levelLabel(parentLevel) })}
              onClick={() => goUp(mode === "one" ? index - 1 : index)}
            >
              <ArrowLeft />
            </Button>
          ) : null}
          <h3 className="mr-auto flex flex-wrap items-baseline gap-x-1.5 text-sm font-semibold">
            {levelLabel(level)}
            {ready ? (
              <span className="text-xs font-normal text-muted-foreground tabular-nums">
                {list.filter((row) => row.active).length}
              </span>
            ) : null}
            {parentRow ? (
              <small
                className={cn(
                  "hidden w-full text-xs font-normal text-muted-foreground",
                  mode === "one" && "block",
                )}
              >
                {t("inColumn", { parent: parentRow.abbr || parentRow.name })}
              </small>
            ) : null}
          </h3>
          {canCreate ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className={cn(mode === "one" && "size-11")}
              aria-label={
                parentRow
                  ? t(`levels.${level}.newIn`, { parent: parentRow.name })
                  : t(`levels.${level}.new`)
              }
              onClick={() => setForm({ level, mode: "create", parentId: parentRow?.id ?? null })}
            >
              <Plus />
            </Button>
          ) : null}
        </header>

        {!ready ? (
          <p className="p-3.5 text-sm text-muted-foreground">{t(`levels.${level}.choose`)}</p>
        ) : list.length === 0 ? (
          <p className="p-3.5 text-sm text-muted-foreground">
            <b className="mb-0.5 block font-medium text-foreground">
              {t(`levels.${level}.noneUnder`, { parent: parentRow?.name ?? "" })}
            </b>
            {capabilities[level].create ? t(`levels.${level}.addFirst`) : null}
          </p>
        ) : (
          <ul
            aria-label={levelLabel(level)}
            className={cn(
              "relative flex flex-col gap-px p-1.5",
              mode === "one" ? "flex-1" : "min-h-0 flex-1 overflow-y-auto overscroll-contain",
            )}
          >
            {list.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  data-row={`${level}:${row.id}`}
                  aria-pressed={selection[index] === row.id}
                  onClick={() => pickRow(row)}
                  className={cn(
                    "grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto_14px] items-center gap-2 rounded-md px-2 py-1 text-left outline-none transition-colors",
                    "hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    "aria-pressed:bg-primary-soft aria-pressed:text-primary-soft-foreground",
                  )}
                >
                  <span className="min-w-0">
                    <b
                      className={cn(
                        "line-clamp-2 block text-sm leading-[18px]",
                        row.active ? "font-medium" : "font-normal text-muted-foreground",
                      )}
                    >
                      {row.name}
                    </b>
                    {subline(row) ? (
                      <small className="block truncate text-xs leading-4 text-muted-foreground">
                        {subline(row)}
                      </small>
                    ) : null}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {index < LEVELS.length - 1 ? row.kids : null}
                  </span>
                  {index < LEVELS.length - 1 ? (
                    <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  ) : (
                    <span />
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}

        {inactiveCount > 0 ? (
          <div className="flex shrink-0 items-center gap-2 border-t px-3.5 py-2 text-xs text-muted-foreground">
            <span className="tabular-nums">{t(`levels.${level}.inactiveCount`, { count: inactiveCount })}</span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className={cn("ml-auto", mode === "one" && "h-11")}
              data-inactive-toggle={level}
              aria-pressed={showInactive[index]}
              aria-label={
                showInactive[index]
                  ? t(`levels.${level}.hideInactiveLabel`)
                  : t(`levels.${level}.showInactiveLabel`, { count: inactiveCount })
              }
              onClick={() => toggleInactive(index)}
            >
              {showInactive[index] ? t("hideInactive") : t("showInactive")}
            </Button>
          </div>
        ) : null}
      </section>
    );
  };

  // ── selected row bar ───────────────────────────────────────────────────────
  const renderBar = () => {
    if (deepest < 0) return null;
    const level = LEVELS[deepest]!;
    const row = rowOf(level, selection[deepest]!);
    if (!row) return null;
    const path = selection
      .slice(0, deepest)
      .map((id, index) => (id != null ? rowOf(LEVELS[index]!, id) : undefined))
      .map((ancestor) => ancestor?.abbr || ancestor?.name)
      .filter(Boolean)
      .join(t("pathSeparator"));
    const facts: React.ReactNode[] = [];
    if (path) facts.push(path);
    if (level === "localFields") {
      facts.push(
        row.timezone ? (
          t("timezone", { zone: timezoneReadableName(row.timezone, locale) })
        ) : (
          <span className="text-warning-soft-foreground">{t("noTimezone")}</span>
        ),
      );
    }
    if (level !== "unions" && row.clubs !== undefined) facts.push(t("clubs", { count: row.clubs }));

    const caps = capabilities[level];
    return (
      <div
        className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-3.5 py-3"
        aria-live="polite"
        aria-label={t("selectedLabel")}
      >
        <div className="min-w-[220px] flex-1">
          <b className="font-semibold">{row.name}</b>
          {row.active ? null : (
            <span className="ml-2 inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {t(`levels.${level}.inactive`)}
            </span>
          )}
          <small className="block text-xs leading-4 text-muted-foreground">
            {t(`kind.${level}`)}
            {facts.map((fact, index) => (
              <React.Fragment key={index}>
                {" · "}
                {fact}
              </React.Fragment>
            ))}
          </small>
        </div>
        {caps.delete ? (
          row.active ? (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive hover:text-destructive max-[900px]:h-11"
              onClick={() => requestDeactivate(row)}
            >
              {t("deactivate")}
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              className="max-[900px]:h-11"
              loading={pending}
              onClick={() => void requestReactivate(row)}
            >
              <RotateCcw />
              {t("reactivate")}
            </Button>
          )
        ) : null}
        {caps.update ? (
          <Button
            type="button"
            variant="secondary"
            className="max-[900px]:h-11"
            onClick={() => setForm({ level, mode: "edit", id: row.id })}
          >
            <Pencil />
            {t("edit")}
          </Button>
        ) : null}
      </div>
    );
  };

  // ── page ───────────────────────────────────────────────────────────────────
  const canDeactivateAny = LEVELS.some((level) => capabilities[level].delete);
  const finding = (
    <>
      {t("finding", {
        unions: activeCount("unions"),
        localFields: activeCount("localFields"),
        districts: activeCount("districts"),
        churches: activeCount("churches"),
      })}
      {canDeactivateAny ? "" : ` ${t("superAdminOnly")}`}
    </>
  );

  const noUnions = territory.rows.unions.length === 0;
  const blockedRow = blocked ? rowOf(blocked.level, blocked.id) : undefined;
  const deactivatingRow = deactivating ? rowOf(deactivating.level, deactivating.id) : undefined;
  const parentInactiveRow = parentInactive ? rowOf(parentInactive.level, parentInactive.id) : undefined;

  const closeForm = (open: boolean) => {
    if (!open) setForm(null);
  };
  const rawOf = <T,>(items: T[], pick: (item: T) => number, id: number) => items.find((item) => pick(item) === id) ?? null;

  return (
    <div className="@container/main flex flex-col gap-4">
      <CatalogPageHeader title={t("title")} />
      <p className="text-sm text-muted-foreground">
        {noUnions ? `${t("emptyTitle")} ${t("emptyBody")}` : finding}
      </p>

      {noUnions ? (
        capabilities.unions.create ? (
          <div>
            <Button type="button" onClick={() => setForm({ level: "unions", mode: "create", parentId: null })}>
              <Plus />
              {t("levels.unions.new")}
            </Button>
          </div>
        ) : null
      ) : (
        <>
          {renderBar()}
          <div
            role="group"
            aria-label={t("columnsLabel")}
            ref={columnsRef}
            data-mode={mode}
            className={cn(
              "grid overflow-hidden rounded-lg border bg-card",
              mode === "four" && "h-[clamp(520px,calc(100dvh-17rem),960px)] grid-rows-[minmax(0,1fr)] grid-cols-4",
              mode === "two" && "h-[clamp(520px,calc(100dvh-17rem),960px)] grid-rows-[minmax(0,1fr)] grid-cols-2",
              mode === "one" && "grid-cols-1",
            )}
          >
            {LEVELS.map((level, index) => renderColumn(level, index))}
          </div>
        </>
      )}

      <UnionFormDialog
        open={form?.level === "unions"}
        onOpenChange={closeForm}
        mode={form?.mode ?? "create"}
        union={form?.level === "unions" && form.mode === "edit" ? rawOf(unions, (u) => u.union_id, form.id) : null}
        countries={countries}
        divisions={divisions}
        onSaved={refresh}
      />
      <LocalFieldFormDialog
        open={form?.level === "localFields"}
        onOpenChange={closeForm}
        mode={form?.mode ?? "create"}
        localField={
          form?.level === "localFields" && form.mode === "edit"
            ? rawOf(localFields, (f) => f.local_field_id, form.id)
            : null
        }
        unions={unions}
        presetUnionId={form?.level === "localFields" && form.mode === "create" ? form.parentId : null}
        reactivateReason={
          form?.level === "localFields" && form.mode === "edit" && form.reactivate ? t("timezoneReason") : null
        }
        onSaved={refresh}
      />
      <DistrictFormDialog
        open={form?.level === "districts"}
        onOpenChange={closeForm}
        mode={form?.mode ?? "create"}
        district={
          form?.level === "districts" && form.mode === "edit"
            ? rawOf(districts, (d) => d.district_id, form.id)
            : null
        }
        localFields={localFields}
        presetLocalFieldId={form?.level === "districts" && form.mode === "create" ? form.parentId : null}
        onSaved={refresh}
      />
      <ChurchFormDialog
        open={form?.level === "churches"}
        onOpenChange={closeForm}
        mode={form?.mode ?? "create"}
        church={
          form?.level === "churches" && form.mode === "edit"
            ? rawOf(churches, (c) => c.church_id, form.id)
            : null
        }
        districts={districts}
        presetDistrictId={form?.level === "churches" && form.mode === "create" ? form.parentId : null}
        onSaved={refresh}
      />

      {deactivatingRow ? (
        <DeactivateDialog
          level={deactivatingRow.level}
          name={deactivatingRow.name}
          open
          pending={pending}
          onConfirm={() => void confirmDeactivate()}
          onCancel={() => setDeactivating(null)}
        />
      ) : null}
      {blockedRow && blocked ? (
        <BlockedDialog
          level={blockedRow.level}
          name={blockedRow.name}
          count={blocked.count}
          open
          onClose={() => setBlocked(null)}
          onViewChildren={
            blockedRow.level !== "churches"
              ? () => {
                  setBlocked(null);
                  setPicked(pathTo(territory, blockedRow.level, blockedRow.id));
                }
              : undefined
          }
        />
      ) : null}
      {parentInactiveRow && parentInactive ? (
        <ParentInactiveDialog
          level={parentInactiveRow.level}
          name={parentInactiveRow.name}
          parentName={parentInactive.parentName}
          open
          onClose={() => setParentInactive(null)}
        />
      ) : null}
    </div>
  );
}
