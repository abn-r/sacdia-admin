"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { FinanceCategory } from "@/lib/api/finances";
import { Segmented, type SegmentedOption } from "@/components/shared/segmented";

export type MovementsView = "all" | "income" | "expense" | "after";

interface MovementsToolbarProps {
  /** Movements of the current view (the total, not the page). Null while loading. */
  count: number | null;
  view: MovementsView;
  onViewChange: (view: MovementsView) => void;
  /** Movements with changes after the closing (changed + deleted); 0 hides the option. */
  afterCount: number;
  search: string;
  onSearchChange: (value: string) => void;
  /** Categories of the catalog for the server-side `categoryId` filter. */
  categories: FinanceCategory[];
  categoryId: number | null;
  onCategoryChange: (id: number | null) => void;
}

/** Above the table: how many, type (with «Tras el cierre» when there is something) and a text search. */
export function MovementsToolbar({
  count,
  view,
  onViewChange,
  afterCount,
  search,
  onSearchChange,
  categories,
  categoryId,
  onCategoryChange,
}: MovementsToolbarProps) {
  const t = useTranslations("finances.ledger");
  const tf = useTranslations("finances.libro");

  const options: SegmentedOption<MovementsView>[] = [
    { value: "all", label: t("viewAll") },
    { value: "income", label: t("viewIncome") },
    { value: "expense", label: t("viewExpense") },
    ...(afterCount > 0
      ? [{ value: "after" as const, label: t("viewAfter", { count: afterCount }) }]
      : []),
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-4 pb-3">
      <h2 className="text-base font-semibold tracking-tight">
        {t("movements")}{" "}
        {count !== null ? (
          <span className="font-normal text-muted-foreground tabular-nums">{count}</span>
        ) : null}
      </h2>
      <Segmented
        size="sm"
        label={t("typeFilter")}
        options={options}
        value={view}
        onChange={onViewChange}
      />
      <NativeSelect
        aria-label={tf("categoryFilter")}
        className="min-w-0 max-w-full"
        value={categoryId === null ? "" : String(categoryId)}
        onChange={(event) =>
          onCategoryChange(event.target.value === "" ? null : Number(event.target.value))
        }
      >
        <option value="">{tf("allCategories")}</option>
        {categories.map((category) => (
          <option key={category.finance_category_id} value={category.finance_category_id}>
            {category.name}
          </option>
        ))}
      </NativeSelect>
      <div className="relative min-w-40 flex-1 sm:max-w-xs">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          value={search}
          maxLength={200}
          aria-label={t("searchLabel")}
          placeholder={tf("searchPlaceholder")}
          onChange={(event) => onSearchChange(event.target.value)}
          className="pl-8"
        />
      </div>
    </div>
  );
}
