"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { Segmented } from "@/components/shared/segmented";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { nextOrdersSearch, TODO_STEPS, type OrdersListState } from "@/lib/materials/order-state";
import type { ViewerMode } from "@/lib/materials/queue";
import type { MaterialOrderCounts, MaterialTodoStep } from "@/lib/types/materials";

const SEARCH_DEBOUNCE_MS = 300;

/** Writes list changes to the URL (tab, filters and page live there). */
export function useOrdersUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return useCallback(
    (changes: Record<string, string | null>) => {
      const qs = nextOrdersSearch(new URLSearchParams(searchParams?.toString() ?? ""), changes);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );
}

export function OrdersFilters({
  state,
  mode,
  multiField,
  fields,
  clubs,
  todoCounts,
}: {
  state: OrdersListState;
  mode: ViewerMode;
  multiField: boolean;
  fields: MaterialOrderCounts["viewer"]["fields"];
  clubs: Array<{ club_id: number; name: string }>;
  todoCounts: MaterialOrderCounts["todo"] | null;
}) {
  const t = useTranslations("materials.orders");
  const go = useOrdersUrl();
  const [q, setQ] = useState(state.q);
  const lastSent = useRef(state.q);

  // Typing waits a moment before it touches the URL; Enter sends at once.
  useEffect(() => {
    if (q.trim() === lastSent.current) return;
    const timer = window.setTimeout(() => {
      lastSent.current = q.trim();
      go({ q: q.trim() || null });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [q, go]);

  const stepLabel = (step: MaterialTodoStep) =>
    mode === "operate" ? t(`steps.operate.${step}`) : t(`steps.supervise.${step}`);
  const withCount = (label: string, count: number | undefined) =>
    count === undefined ? label : `${label} ${count}`;

  return (
    <div className="space-y-3">
      {state.tab === "todo" ? (
        <Segmented<"all" | MaterialTodoStep>
          label={mode === "operate" ? t("steps.labelOperate") : t("steps.labelSupervise")}
          value={state.step ?? "all"}
          onChange={(value) => go({ step: value === "all" ? null : value })}
          className="max-w-full overflow-x-auto"
          options={[
            { value: "all", label: withCount(t("steps.all"), todoCounts?.total) },
            ...TODO_STEPS.map((step) => ({
              value: step,
              label: withCount(stepLabel(step), todoCounts?.[step]),
            })),
          ]}
        />
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {multiField ? (
          <Select
            value={state.field !== null ? String(state.field) : "all"}
            onValueChange={(value) => go({ field: value === "all" ? null : value, club: null })}
          >
            <SelectTrigger className="w-full sm:w-56" aria-label={t("filters.field")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("filters.allFields")}</SelectItem>
              {fields.map((f) => (
                <SelectItem key={f.local_field_id} value={String(f.local_field_id)}>
                  {f.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        <Select
          value={state.club !== null ? String(state.club) : "all"}
          onValueChange={(value) => go({ club: value === "all" ? null : value })}
        >
          <SelectTrigger className="w-full sm:w-48" aria-label={t("filters.club")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filters.allClubs")}</SelectItem>
            {clubs.map((c) => (
              <SelectItem key={c.club_id} value={String(c.club_id)}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {state.tab === "todo" ? (
          <Select
            value={state.entrega ?? "all"}
            onValueChange={(value) => go({ entrega: value === "all" ? null : value })}
          >
            <SelectTrigger className="w-full sm:w-48" aria-label={t("filters.entrega")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("filters.entregaAll")}</SelectItem>
              <SelectItem value="recoger">{t("filters.recoger")}</SelectItem>
              <SelectItem value="envio">{t("filters.envio")}</SelectItem>
            </SelectContent>
          </Select>
        ) : null}

        {state.tab === "closed" ? (
          <Select
            value={state.closed ?? "all"}
            onValueChange={(value) => go({ closed: value === "all" ? null : value })}
          >
            <SelectTrigger className="w-full sm:w-56" aria-label={t("filters.closedLabel")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("filters.closedAll")}</SelectItem>
              <SelectItem value="entregada">{t("filters.entregada")}</SelectItem>
              <SelectItem value="cancelada">{t("filters.cancelada")}</SelectItem>
            </SelectContent>
          </Select>
        ) : null}

        <div className="relative w-full sm:w-64">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={q}
            placeholder={t("filters.search")}
            aria-label={t("filters.searchLabel")}
            className="pl-9"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                lastSent.current = q.trim();
                go({ q: q.trim() || null });
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
