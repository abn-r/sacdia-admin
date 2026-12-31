"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { EvidenceReviewSummary } from "@/lib/api/evidence-review";

import type { QueueParams } from "./queue-model";

export type ClubTypeOption = { id: number; name: string };

type Patch = Partial<Pick<QueueParams, "q" | "localFieldId" | "clubId" | "clubTypeId">>;

const SEARCH_DEBOUNCE_MS = 400;

/**
 * Search plus the filters of the queue, all resolved by the server. The local
 * field select only shows for an actor with more than one field; the club and
 * club type selects only when there is something to choose.
 */
export function QueueFilters({
  params,
  filters,
  clubTypes,
  onChange,
  searchOnly = false,
}: {
  params: QueueParams;
  filters: EvidenceReviewSummary["filters"] | undefined;
  clubTypes: ClubTypeOption[];
  onChange: (patch: Patch) => void;
  /** Instructor proposals only take a search text. */
  searchOnly?: boolean;
}) {
  const t = useTranslations("queues.classes");
  const id = useId();
  const [text, setText] = useState(params.q);
  const [syncedQ, setSyncedQ] = useState(params.q);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The URL is the source of truth (back button, «Quitar filtros»).
  if (syncedQ !== params.q) {
    setSyncedQ(params.q);
    setText(params.q);
  }
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function onSearch(value: string) {
    setText(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange({ q: value.trim() }), SEARCH_DEBOUNCE_MS);
  }

  const fields = filters?.local_fields ?? [];
  const allClubs = filters?.clubs ?? [];
  const clubs = allClubs.filter(
    (club) =>
      (params.localFieldId === null || club.local_field_id === params.localFieldId) &&
      (params.clubTypeId === null || club.club_type_ids.includes(params.clubTypeId)),
  );
  const presentTypeIds = new Set(allClubs.flatMap((club) => club.club_type_ids));
  const types = clubTypes.filter((type) => presentTypeIds.has(type.id));

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative w-[300px] max-sm:w-full">
        <Label htmlFor={`${id}-q`} className="sr-only">
          {t("search.label")}
        </Label>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id={`${id}-q`}
          type="search"
          autoComplete="off"
          placeholder={t("search.placeholder")}
          value={text}
          onChange={(event) => onSearch(event.target.value)}
          className="bg-background pl-9"
        />
      </div>

      {!searchOnly && fields.length > 1 ? (
        <FilterSelect
          id={`${id}-field`}
          label={t("filters.field")}
          allLabel={t("filters.fieldAll")}
          value={params.localFieldId}
          options={fields.map((field) => ({ value: field.id, label: field.name }))}
          onChange={(value) => onChange({ localFieldId: value, clubId: null })}
        />
      ) : null}

      {!searchOnly && allClubs.length > 1 ? (
        <FilterSelect
          id={`${id}-club`}
          label={t("filters.club")}
          allLabel={t("filters.clubAll")}
          value={params.clubId}
          options={clubs.map((club) => ({ value: club.id, label: club.name }))}
          onChange={(value) => onChange({ clubId: value })}
        />
      ) : null}

      {!searchOnly && types.length > 1 ? (
        <FilterSelect
          id={`${id}-type`}
          label={t("filters.type")}
          allLabel={t("filters.typeAll")}
          value={params.clubTypeId}
          options={types.map((type) => ({ value: type.id, label: type.name }))}
          onChange={(value) => onChange({ clubTypeId: value, clubId: null })}
        />
      ) : null}
    </div>
  );
}

function FilterSelect({
  id,
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  allLabel: string;
  value: number | null;
  options: { value: number; label: string }[];
  onChange: (value: number | null) => void;
}) {
  return (
    <div className="w-[220px] max-sm:w-full">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <NativeSelect
        id={id}
        className="w-full"
        value={value === null ? "all" : String(value)}
        onChange={(event) => onChange(event.target.value === "all" ? null : Number(event.target.value))}
      >
        <option value="all">{allLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={String(option.value)}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
