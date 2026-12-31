"use client";

import { useTranslations } from "next-intl";
import { EndpointErrorBanner } from "@/components/shared/endpoint-error-banner";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  FinanceByCategory,
  FinanceCategoryBreakdownItem,
} from "@/lib/api/finances";
import { useFinanceMoney } from "@/lib/finances/money";
import { cn } from "@/lib/utils";

interface FinancesByCategoryProps {
  data: FinanceByCategory | null;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  /** «noviembre 2026» / «2026»: what the breakdown covers, shown at the right of the title. */
  periodLabel?: string;
}

/**
 * «Por categoría»: one list per type, thin bars proportional to the largest
 * item, the top one in full ink. The data is loaded by the ledger (it also
 * feeds the movement counts of the figures strip).
 */
export function FinancesByCategory({
  data,
  loading = false,
  error = false,
  onRetry,
  periodLabel,
}: FinancesByCategoryProps) {
  const t = useTranslations("finances.byCategory");

  return (
    <section
      className="space-y-3 rounded-xl bg-card p-4 shadow-card"
      aria-labelledby="finances-by-category-title"
      data-testid="finances-category-rail"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="finances-by-category-title" className="text-base font-semibold tracking-tight">
          {t("title")}
        </h2>
        {periodLabel ? <span className="text-xs text-muted-foreground">{periodLabel}</span> : null}
      </div>

      {loading && !data ? (
        <div className="space-y-4" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          ))}
        </div>
      ) : error && !data ? (
        <EndpointErrorBanner state="missing" detail={t("loadError")} onRetry={onRetry} />
      ) : data ? (
        <div className="space-y-5">
          <CategoryList
            title={t("incomeTitle")}
            items={data.income}
            total={data.totals.income}
            tone="income"
          />
          <CategoryList
            title={t("expenseTitle")}
            items={data.expenses}
            total={data.totals.expenses}
            tone="expense"
          />
        </div>
      ) : null}
    </section>
  );
}

function CategoryList({
  title,
  items,
  total,
  tone,
}: {
  title: string;
  items: FinanceCategoryBreakdownItem[];
  total: number;
  tone: "income" | "expense";
}) {
  const t = useTranslations("finances.byCategory");
  const money = useFinanceMoney();
  const max = items.reduce((acc, item) => Math.max(acc, item.total), 0);

  return (
    <div className="space-y-2" data-testid={`by-category-${tone}`}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        <p className="text-sm font-semibold tabular-nums">{money.plain(total)}</p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item, index) => {
            const width = max > 0 ? Math.max(2, (item.total / max) * 100) : 0;
            const share = total > 0 ? Math.round((item.total / total) * 100) : 0;
            return (
              <li key={item.category_id} className="space-y-1">
                <div className="flex items-baseline gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">
                    {item.name}{" "}
                    <span className="text-xs text-muted-foreground tabular-nums">
                      · {item.count}
                      <span className="sr-only"> {t("movementsSr", { count: item.count })}</span>
                    </span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">{money.plain(item.total)}</span>
                  <span className="w-9 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                    {share}%
                  </span>
                </div>
                <div aria-hidden="true" className="h-1 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      index === 0 ? "bg-foreground/80" : "bg-muted-foreground/50",
                    )}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
