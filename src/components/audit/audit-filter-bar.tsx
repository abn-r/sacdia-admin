"use client";

import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClubSelect } from "@/components/shared/selectors/club-select";
import type { AdminAuditLogActors } from "@/lib/api/audit-logs";
import { auditPersonName } from "@/lib/audit/audit-event";
import {
  AUDIT_CATEGORIES,
  AUDIT_PERIODS,
  hasAuditNarrowing,
  type AuditFilters,
} from "@/lib/audit/audit-filters";
import type { AuditText } from "./use-audit-text";

const ALL = "all";
const SEARCH_DEBOUNCE_MS = 300;

export interface AuditFilterBarProps {
  filters: AuditFilters;
  onChange: (patch: Partial<AuditFilters>, remove?: ReadonlyArray<keyof AuditFilters>) => void;
  onClear: () => void;
  actors: AdminAuditLogActors | null;
  /** user_id -> name, collected from the rows already seen. */
  knownNames: ReadonlyMap<string, string>;
  today: string;
  text: AuditText;
}

type Chip = { key: keyof AuditFilters; label: string; remove: ReadonlyArray<keyof AuditFilters> };

export function AuditFilterBar({ filters, onChange, onClear, actors, knownNames, today, text }: AuditFilterBarProps) {
  const t = useTranslations("audit.screen");
  const [searchText, setSearchText] = useState(filters.q ?? "");

  // The URL is the source of truth: follow it when it changes from outside (clear, pivot).
  useEffect(() => {
    setSearchText((current) => ((filters.q ?? "") === current.trim() ? current : (filters.q ?? "")));
  }, [filters.q]);

  // The box is local while typing and reaches the URL after a pause.
  useEffect(() => {
    if ((filters.q ?? "") === searchText.trim()) return;
    const timer = setTimeout(() => {
      onChange({ q: searchText.trim() || undefined }, searchText.trim() ? [] : ["q"]);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // Only typing schedules a change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const whoValue = filters.who ?? ALL;
  const knownActor = actors?.items.some((a) => a.user_id === filters.who) ?? false;
  const unlistedWho = filters.who && filters.who !== "none" && !knownActor ? filters.who : null;

  const chips: Chip[] = [];
  if (filters.about) {
    const name = knownNames.get(filters.about);
    chips.push({
      key: "about",
      label: name ? t("filters.chipAbout", { name }) : t("filters.chipAboutUnknown"),
      remove: ["about"],
    });
  }
  if (filters.ip) chips.push({ key: "ip", label: t("filters.chipIp", { ip: filters.ip }), remove: ["ip"] });
  if (filters.entity) {
    chips.push({
      key: "entity",
      label: t("filters.chipEntity", { record: filters.entity.replace(":", " · ") }),
      remove: ["entity"],
    });
  }
  if (filters.corr) chips.push({ key: "corr", label: t("filters.chipCorr"), remove: ["corr"] });
  if (filters.day) {
    chips.push({ key: "day", label: text.dayLabel(filters.day, today), remove: ["day"] });
  }
  if (filters.from || filters.to) {
    const label =
      filters.from && filters.to
        ? t("filters.chipRange", { from: filters.from, to: filters.to })
        : filters.from
          ? t("filters.chipFrom", { date: filters.from })
          : t("filters.chipTo", { date: filters.to ?? "" });
    chips.push({ key: "from", label, remove: ["from", "to"] });
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
        <div className="relative col-span-2 w-full sm:w-[280px]">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            maxLength={100}
            autoComplete="off"
            aria-label={t("filters.searchLabel")}
            placeholder={t("filters.search")}
            className="pl-8"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>

        <Select
          value={filters.period}
          onValueChange={(value) =>
            onChange({ period: value as AuditFilters["period"] }, ["day", "from", "to"])
          }
        >
          <SelectTrigger aria-label={t("filters.period")} className="w-full sm:w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AUDIT_PERIODS.map((p) => (
              <SelectItem key={p} value={p}>
                {t(`periods.${p}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={whoValue}
          onValueChange={(value) => onChange(value === ALL ? {} : { who: value }, value === ALL ? ["who"] : [])}
        >
          <SelectTrigger aria-label={t("filters.who")} className="w-full sm:w-[200px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("filters.whoAll")}</SelectItem>
            {actors && actors.none_count > 0 ? (
              <SelectItem value="none">{`${t("filters.whoNone")} (${actors.none_count.toLocaleString()})`}</SelectItem>
            ) : filters.who === "none" ? (
              <SelectItem value="none">{t("filters.whoNone")}</SelectItem>
            ) : null}
            {unlistedWho ? (
              <SelectItem value={unlistedWho}>{knownNames.get(unlistedWho) ?? t("filters.whoOne")}</SelectItem>
            ) : null}
            {actors?.items.map((actor) => (
              <SelectItem key={actor.user_id} value={actor.user_id}>
                {`${auditPersonName(actor) ?? t("filters.whoOne")} (${actor.count.toLocaleString()})`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.cat ?? ALL}
          onValueChange={(value) =>
            onChange(value === ALL ? {} : { cat: value as AuditFilters["cat"] }, value === ALL ? ["cat"] : [])
          }
        >
          <SelectTrigger aria-label={t("filters.cat")} className="w-full sm:w-[210px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("filters.catAll")}</SelectItem>
            {AUDIT_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {t(`categories.${c}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <ClubSelect
          value={filters.club ?? null}
          onChange={(clubId) =>
            onChange(clubId === null ? {} : { club: clubId }, clubId === null ? ["club"] : [])
          }
          placeholder={t("filters.clubAll")}
          className="sm:w-[210px]"
        />

        {hasAuditNarrowing(filters) ? (
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            {t("filters.clear")}
          </Button>
        ) : null}
      </div>

      {chips.length > 0 ? (
        <div role="group" aria-label={t("filters.chipsLabel")} className="flex flex-wrap items-center gap-1.5">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              aria-label={t("filters.removeChip", { label: chip.label })}
              onClick={() => onChange({}, chip.remove)}
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted py-0 pr-1.5 pl-3 text-xs outline-none hover:bg-muted/70 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {chip.label}
              <X aria-hidden className="size-3.5 text-muted-foreground" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
