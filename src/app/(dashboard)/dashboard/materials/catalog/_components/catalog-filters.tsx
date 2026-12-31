"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { Segmented } from "@/components/shared/segmented";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATALOG_PROGRAM_IDS, nextCatalogSearch, type CatalogState } from "@/lib/materials/catalog-state";

const SEARCH_DEBOUNCE_MS = 300;

export type CatalogFieldOption = { local_field_id: number; name: string };

/** Writes catalog changes to the URL (tab, field, filters and page live there). */
export function useCatalogUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return useCallback(
    (changes: Record<string, string | null>) => {
      const qs = nextCatalogSearch(new URLSearchParams(searchParams?.toString() ?? ""), changes);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );
}

/** Field picker: the only control while a multi-field reader has not chosen one. */
export function CatalogFieldSelect({
  value,
  fields,
}: {
  value: number | null;
  fields: CatalogFieldOption[];
}) {
  const t = useTranslations("materials.catalog.filters");
  const go = useCatalogUrl();
  return (
    <Select value={value !== null ? String(value) : undefined} onValueChange={(next) => go({ field: next })}>
      <SelectTrigger className="w-full sm:w-56" aria-label={t("field")}>
        <SelectValue placeholder={t("chooseField")} />
      </SelectTrigger>
      <SelectContent>
        {fields.map((f) => (
          <SelectItem key={f.local_field_id} value={String(f.local_field_id)}>
            {f.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function CatalogFilters({
  state,
  showField,
  fields,
  counts,
}: {
  state: CatalogState;
  showField: boolean;
  fields: CatalogFieldOption[];
  /** Counts ignore the stock filter, so the segment numbers stay put while it changes. */
  counts: { total: number; agotados: number; pocas: number } | null;
}) {
  const t = useTranslations("materials.catalog.filters");
  const tProgram = useTranslations("ops.materials.form.product.programs");
  const go = useCatalogUrl();
  const [q, setQ] = useState(state.q);
  const lastSent = useRef(state.q);

  useEffect(() => {
    if (q.trim() === lastSent.current) return;
    const timer = window.setTimeout(() => {
      lastSent.current = q.trim();
      go({ q: q.trim() || null });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [q, go]);

  const withCount = (label: string, count: number | undefined) =>
    count === undefined ? label : `${label} ${count}`;

  return (
    <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
      {showField ? <CatalogFieldSelect value={state.field} fields={fields} /> : null}

      <Select
        value={state.program !== null ? String(state.program) : "all"}
        onValueChange={(value) => go({ program: value === "all" ? null : value })}
      >
        <SelectTrigger className="w-full sm:w-48" aria-label={t("program")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("allPrograms")}</SelectItem>
          {CATALOG_PROGRAM_IDS.map((id) => (
            <SelectItem key={id} value={String(id)}>
              {tProgram(String(id) as "1" | "2" | "3")}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Segmented<"all" | "agotado" | "pocas">
        label={t("stock")}
        value={state.stock ?? "all"}
        onChange={(value) => go({ stock: value === "all" ? null : value })}
        className="max-w-full overflow-x-auto"
        options={[
          { value: "all", label: withCount(t("all"), counts?.total) },
          { value: "agotado", label: withCount(t("out"), counts?.agotados) },
          { value: "pocas", label: withCount(t("low"), counts?.pocas) },
        ]}
      />

      <Select value={state.active} onValueChange={(value) => go({ active: value === "true" ? null : value })}>
        <SelectTrigger className="w-full sm:w-36" aria-label={t("status")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="true">{t("active")}</SelectItem>
          <SelectItem value="false">{t("inactive")}</SelectItem>
          <SelectItem value="all">{t("allStatus")}</SelectItem>
        </SelectContent>
      </Select>

      <div className="relative w-full sm:w-64">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={q}
          placeholder={t("search")}
          aria-label={t("searchLabel")}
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
  );
}
