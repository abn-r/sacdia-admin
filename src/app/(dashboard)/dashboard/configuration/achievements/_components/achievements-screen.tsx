"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useFormatNumber } from "@/lib/format-locale";
import { Layers, Plus, Search, Trophy } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  dependentsOf,
  filterAchievements,
  groupByCategory,
  type AchievementRow,
  type AchievementShow,
  type CategoryRow,
} from "@/lib/achievements/admin-list";
import { setAchievementActiveAction } from "@/lib/achievements/actions";
import { parseCriteria } from "@/lib/achievements/rules";
import { newAchievementHref } from "@/lib/achievements/routes";
import { cn } from "@/lib/utils";

import { AchievementMedal } from "./achievement-medal";
import { AchievementSheet } from "./achievement-sheet";
import { CategoriesSheet } from "./categories-sheet";
import { useRuleWords } from "./rule-text";

interface AchievementsScreenProps {
  rows: AchievementRow[];
  categories: CategoryRow[];
  canManage: boolean;
}

/**
 * Logros (V2): one screen for every category. Tabs for the ones that are on and
 * off, search, a section per category; each row says the rule in words, the
 * tier and how many members have it. A row opens a sheet with how a member sees it.
 */
export function AchievementsScreen({ rows, categories, canManage }: AchievementsScreenProps) {
  const t = useTranslations("achievements.screen");
  const tTier = useTranslations("achievements.cards.preview.tierLabels");
  const formatNumber = useFormatNumber();
  const router = useRouter();
  const words = useRuleWords();
  const [pending, startTransition] = useTransition();

  const [show, setShow] = useState<AchievementShow>("on");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [turningOff, setTurningOff] = useState<AchievementRow | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const counts = useMemo(
    () => ({
      on: rows.filter((row) => row.active).length,
      off: rows.filter((row) => !row.active).length,
    }),
    [rows],
  );
  const sections = useMemo(
    () => groupByCategory(filterAchievements(rows, { show, query }), categories, t("noCategory")),
    [rows, categories, show, query, t],
  );
  const byId = useMemo(() => new Map(rows.map((row) => [row.id, row])), [rows]);
  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories],
  );
  const selected = selectedId !== null ? (byId.get(selectedId) ?? null) : null;
  const fallbackCategoryId = categories[0]?.id ?? 0;

  function setActive(row: AchievementRow, active: boolean) {
    startTransition(async () => {
      const result = await setAchievementActiveAction(row.id, active);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t(active ? "turnedOn" : "turnedOff", { name: row.name }));
      router.refresh();
    });
  }

  async function confirmTurnOff() {
    if (!turningOff) return;
    const result = await setAchievementActiveAction(turningOff.id, false);
    if (result.error) throw new Error(result.error);
    toast.success(t("turnedOff", { name: turningOff.name }));
    router.refresh();
  }

  const dependentsOfOff = turningOff ? dependentsOf(rows, turningOff.id) : [];

  return (
    <div className="@container space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-semibold text-lg tracking-tight">{t("title")}</h2>
          <p className="max-w-prose text-muted-foreground text-sm">
            {t.rich("description", {
              count: counts.on,
              b: (chunks) => <b className="font-semibold text-foreground">{chunks}</b>,
            })}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button type="button" variant="outline" onClick={() => setCategoriesOpen(true)}>
            <Layers aria-hidden="true" />
            {t("categories")}
          </Button>
          {canManage && fallbackCategoryId ? (
            <Button asChild>
              <Link href={newAchievementHref(fallbackCategoryId)}>
                <Plus aria-hidden="true" />
                {t("new")}
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={show} onValueChange={(value) => setShow(value as AchievementShow)}>
          <TabsList aria-label={t("tabsLabel")}>
            <TabsTrigger value="on">
              {t("tabs.on")} <span className="text-muted-foreground tabular-nums">{counts.on}</span>
            </TabsTrigger>
            <TabsTrigger value="off">
              {t("tabs.off")} <span className="text-muted-foreground tabular-nums">{counts.off}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative w-full sm:w-64">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="pl-8"
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={Trophy} title={t("empty.title")} description={t("empty.description")} />
      ) : sections.length === 0 ? (
        <EmptyState
          icon={Search}
          variant="no-results"
          title={show === "off" && counts.off === 0 ? t("noneOff.title") : t("noMatch.title")}
          description={
            show === "off" && counts.off === 0 ? t("noneOff.description") : t("noMatch.description")
          }
        />
      ) : (
        sections.map(({ category, rows: sectionRows }) => (
          <section
            key={category.id}
            aria-labelledby={`achievements-cat-${category.id}`}
            className="grid gap-4 @3xl:grid-cols-[200px_minmax(0,1fr)] @3xl:gap-8"
          >
            <div className="space-y-0.5">
              <h3 id={`achievements-cat-${category.id}`} className="font-semibold text-base tracking-tight">
                {category.name}
              </h3>
              {category.description ? (
                <p className="text-muted-foreground text-sm">{category.description}</p>
              ) : null}
            </div>
            <ul className="@container/list min-w-0 divide-y rounded-xl border bg-card">
              {sectionRows.map((row) => {
                const conditions = parseCriteria(row.criteria);
                const first = conditions[0];
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(row.id)}
                      aria-haspopup="dialog"
                      className={cn(
                        "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset @lg/list:grid-cols-[auto_minmax(0,1fr)_96px_92px]",
                        selectedId === row.id && "bg-muted/60",
                      )}
                    >
                      <AchievementMedal
                        tier={row.tier}
                        secret={row.secret}
                        inactive={!row.active}
                        icon={category.icon}
                        imageUrl={row.badgeImageUrl}
                      />
                      <span className="min-w-0">
                        <b className="block truncate font-medium text-sm">
                          {row.name}
                          {row.secret ? (
                            <span className="font-normal text-muted-foreground"> · {t("secret")}</span>
                          ) : null}
                        </b>
                        <small className="block truncate text-muted-foreground text-xs">
                          {first ? words(first) : t("noRule")}
                          {conditions.length > 1
                            ? ` ${t("moreConditions", { count: conditions.length - 1 })}`
                            : ""}
                          {row.prerequisiteName
                            ? ` · ${t("after", { name: row.prerequisiteName })}`
                            : ""}
                        </small>
                      </span>
                      <span className="hidden flex-col gap-0.5 text-sm @lg/list:flex">
                        <span>{tTier(row.tier)}</span>
                        <small className="text-muted-foreground text-xs">
                          {t("points", { count: row.points })}
                        </small>
                      </span>
                      <span className="flex flex-col text-right text-sm tabular-nums">
                        <b className="font-medium">{formatNumber(row.earnedCount)}</b>
                        <small className="text-muted-foreground text-xs">
                          {row.inProgressCount > 0
                            ? t("inProgress", { count: row.inProgressCount })
                            : t("haveIt")}
                        </small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <Fragment>
        <AchievementSheet
          row={selected}
          category={selected?.categoryId ? (categoryById.get(selected.categoryId) ?? null) : null}
          dependents={selected ? dependentsOf(rows, selected.id) : []}
          canManage={canManage}
          fallbackCategoryId={fallbackCategoryId}
          pending={pending}
          onClose={() => setSelectedId(null)}
          onTurnOff={() => selected && setTurningOff(selected)}
          onTurnOn={() => selected && setActive(selected, true)}
        />

        <CategoriesSheet
          open={categoriesOpen}
          onOpenChange={setCategoriesOpen}
          categories={categories}
          rows={rows}
          canManage={canManage}
        />

        <ConfirmDialog
          open={turningOff !== null}
          onOpenChange={(open) => {
            if (!open) setTurningOff(null);
          }}
          tone="destructive"
          title={t("turnOffDialog.title", { name: turningOff?.name ?? "" })}
          description={
            turningOff ? (
              <div className="space-y-2">
                <p>{t("turnOffDialog.nobody")}</p>
                {turningOff.earnedCount > 0 ? (
                  <p>
                    {t("turnOffDialog.holders", {
                      count: turningOff.earnedCount,
                      points: turningOff.points,
                    })}
                  </p>
                ) : null}
                {dependentsOfOff.length > 0 ? (
                  <p className="text-warning">
                    {t("turnOffDialog.dependents", {
                      names: dependentsOfOff.map((row) => `«${row.name}»`).join(", "),
                    })}
                  </p>
                ) : null}
              </div>
            ) : null
          }
          confirmLabel={t("turnOffDialog.confirm")}
          onConfirm={confirmTurnOff}
        />
      </Fragment>
    </div>
  );
}
