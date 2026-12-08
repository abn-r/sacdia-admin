"use client";

import { useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { HealthCatalogItem } from "@/lib/api/user-profile";

interface CatalogMultiSelectProps {
  label: string;
  options: readonly HealthCatalogItem[];
  value: readonly number[];
  onChange: (next: number[]) => void;
  disabled?: boolean;
}

/**
 * Multi-select over a catalog: a searchable list of checkboxes. Selected items
 * stay checked while the search hides them, and the count is announced.
 */
export function CatalogMultiSelect({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: CatalogMultiSelectProps) {
  const t = useTranslations("people.userDetail.healthEdit");
  const baseId = useId();
  const [query, setQuery] = useState("");

  const selected = useMemo(() => new Set(value), [value]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? options.filter((item) => item.name.toLowerCase().includes(needle)) : options;
  }, [options, query]);

  function toggle(id: number, checked: boolean) {
    onChange(checked ? [...value, id] : value.filter((current) => current !== id));
  }

  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="flex w-full items-baseline justify-between gap-2 text-sm font-medium">
        <span>{label}</span>
        <span className="text-xs font-normal text-muted-foreground" aria-live="polite">
          {t("selected", { count: value.length })}
        </span>
      </legend>
      {options.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("catalogEmpty")}</p>
      ) : (
        <>
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("search")}
            aria-label={`${label}: ${t("search")}`}
            autoComplete="off"
          />
          <ul className="relative max-h-44 overflow-y-auto rounded-lg border bg-background p-1">
            {visible.length === 0 ? (
              <li className="px-2 py-2 text-sm text-muted-foreground">{t("noMatches")}</li>
            ) : (
              visible.map((item) => {
                const id = `${baseId}-${item.id}`;
                return (
                  <li key={item.id}>
                    <Label
                      htmlFor={id}
                      className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 font-normal hover:bg-muted"
                    >
                      <Checkbox
                        id={id}
                        checked={selected.has(item.id)}
                        onCheckedChange={(checked) => toggle(item.id, checked === true)}
                      />
                      <span className="text-sm">{item.name}</span>
                    </Label>
                  </li>
                );
              })
            )}
          </ul>
        </>
      )}
    </fieldset>
  );
}
