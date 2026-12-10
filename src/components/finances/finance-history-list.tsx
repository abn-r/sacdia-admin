"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import {
  getFinanceCategories,
  getFinancePostClosingChanges,
  type FinanceCategory,
  type FinancePostClosingAction,
  type FinancePostClosingChange,
} from "@/lib/api/finances";
import { useFinanceDates } from "@/lib/finances/dates";
import { useFinanceMoney } from "@/lib/finances/money";

/** Tracked fields shown to the reader; year and month follow the date, so they stay out. */
const SHOWN_FIELDS = ["amount", "finance_date", "finance_category_id", "description"] as const;
type ShownField = (typeof SHOWN_FIELDS)[number];

const ACTION_KEYS: Record<FinancePostClosingAction, "create" | "update" | "delete"> = {
  create: "create",
  update: "update",
  delete: "delete",
};

/**
 * «Cambios tras el cierre» of one movement: a plain list, newest first. Each
 * entry says what happened, who did it and when, the previous → new value of
 * each field and the note. Not a timeline: no dots, no connecting line.
 * Loads only when the movement has changes after the closing.
 */
export function FinanceHistoryList({ financeId }: { financeId: number }) {
  const t = useTranslations("finances.history");
  const [changes, setChanges] = useState<FinancePostClosingChange[] | null>(null);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getFinancePostClosingChanges(financeId)
      .then((rows) => {
        if (cancelled) return;
        setChanges(rows);
        if (rows.some((row) => "finance_category_id" in row.changes)) {
          // Category changes carry ids; names are only fetched when one is needed.
          void getFinanceCategories()
            .then((list) => !cancelled && setCategories(list))
            .catch(() => undefined);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [financeId, attempt]);

  const retry = () => {
    setFailed(false);
    setChanges(null);
    setAttempt((n) => n + 1);
  };

  if (failed) {
    return <ErrorState variant="inline" description={t("loadError")} onRetry={retry} />;
  }

  if (changes === null) {
    return (
      <div className="space-y-3" aria-busy="true" data-testid="finance-history-loading">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (changes.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("empty")}</p>;
  }

  return (
    <ul
      className="divide-y overflow-hidden rounded-xl bg-card shadow-card"
      aria-label={t("listLabel")}
      data-testid="finance-history"
    >
      {changes.map((change) => (
        <HistoryEntry key={change.id} change={change} categories={categories} />
      ))}
    </ul>
  );
}

function HistoryEntry({
  change,
  categories,
}: {
  change: FinancePostClosingChange;
  categories: FinanceCategory[];
}) {
  const t = useTranslations("finances.history");
  const dates = useFinanceDates();
  const money = useFinanceMoney();

  const fieldValue = (field: ShownField, value: string | number | boolean | null): string => {
    if (value === null || value === "") return t("noValue");
    if (field === "amount") return money.plain(Number(value));
    if (field === "finance_date") return dates.day(String(value));
    if (field === "finance_category_id") {
      const name = categories.find((c) => c.finance_category_id === Number(value))?.name;
      return name ?? t("categoryFallback", { id: String(value) });
    }
    return String(value);
  };

  const lines = SHOWN_FIELDS.flatMap((field) => {
    const pair = change.changes[field];
    return pair ? [{ field, from: pair.from, to: pair.to }] : [];
  });

  return (
    <li className="space-y-1 px-4 py-3">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <b className="text-sm font-semibold">{t(`action.${ACTION_KEYS[change.action]}`)}</b>
        <span className="text-xs text-muted-foreground">
          {change.actor.name || t("unknownActor")} ·{" "}
          <span className="tabular-nums">{dates.timestamp(change.created_at)}</span>
        </span>
      </p>
      {lines.length > 0 ? (
        <ul className="space-y-0.5 text-sm tabular-nums">
          {lines.map((line) => (
            <li key={line.field}>
              {t("change", {
                field: t(`field.${line.field}`),
                from: fieldValue(line.field, line.from),
                to: fieldValue(line.field, line.to),
              })}
            </li>
          ))}
        </ul>
      ) : null}
      {change.note ? <p className="text-sm text-foreground">{change.note}</p> : null}
    </li>
  );
}
