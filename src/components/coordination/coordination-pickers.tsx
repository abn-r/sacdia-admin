"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, Check, ChevronsUpDown, Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  searchCoordinationCandidates,
  type CoordinationCandidate,
  type CoordinationFieldCoverage,
  type CoordinationSection,
} from "@/lib/api/coordination";
import { useRoleLabel } from "@/lib/auth/role-labels";
import {
  clubsOf,
  directorConflicts,
  districtName,
  personName,
  sectionLabel,
} from "@/lib/coordination/coverage";
import { cn } from "@/lib/utils";

/** The person picked in the dialog (kept apart from the search results, which change). */
export type PickedPerson = {
  user_id: string;
  name: string;
  sub: string;
  /** Unknown (undefined) when the person did not come from the candidates list. */
  director_section_ids?: number[];
};

export function usePickedFromCandidate(coverage: CoordinationFieldCoverage) {
  const roleLabel = useRoleLabel();
  return (candidate: CoordinationCandidate): PickedPerson => {
    const other =
      candidate.local_field_id !== null && candidate.local_field_id !== coverage.local_field.local_field_id
        ? candidate.local_field_name
        : null;
    return {
      user_id: candidate.user_id,
      name: personName(candidate),
      sub: [candidate.email, roleLabel(candidate.role_name), other].filter(Boolean).join(" · "),
      director_section_ids: candidate.director_section_ids,
    };
  };
}

const TRIGGER = "h-auto min-h-9 w-full justify-between px-3 py-1.5 text-left font-normal";

/** Person with server search (`candidates?q=`): name, email and role; directors of the scope disabled with why. */
export function CandidateCombobox({
  id,
  coverage,
  value,
  onChange,
  slotSections,
  invalid,
}: {
  id: string;
  coverage: CoordinationFieldCoverage;
  value: PickedPerson | null;
  onChange: (person: PickedPerson) => void;
  /** Sections of the chosen scope, or null while the scope is incomplete. */
  slotSections: CoordinationSection[] | null;
  invalid?: boolean;
}) {
  const t = useTranslations("coordination.assign");
  const toPicked = usePickedFromCandidate(coverage);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{
    key: string;
    status: "ready" | "error";
    items: CoordinationCandidate[];
    truncated: boolean;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const fieldId = coverage.local_field.local_field_id;
  const allFields = Boolean(coverage.can_search_all_fields);
  const request = useRef(0);
  // The result belongs to one search; until it arrives the list shows «Buscando…».
  const key = `${fieldId}|${query}|${attempt}`;
  const state =
    result && result.key === key ? result : { key, status: "loading" as const, items: [], truncated: false };

  useEffect(() => {
    if (!open) return;
    const id = ++request.current;
    const timer = setTimeout(() => {
      searchCoordinationCandidates(fieldId, query, allFields)
        .then((found) => {
          if (id !== request.current) return;
          setResult({ key, status: "ready", items: found.items, truncated: found.truncated });
        })
        .catch(() => {
          if (id !== request.current) return;
          setResult({ key, status: "error", items: [], truncated: false });
        });
    }, query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [open, query, fieldId, allFields, key]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          className={cn(TRIGGER, !value && "text-muted-foreground")}
        >
          {value ? (
            <span className="min-w-0">
              <span className="block truncate text-foreground text-sm">{value.name}</span>
              {value.sub ? <span className="block truncate text-muted-foreground text-xs">{value.sub}</span> : null}
            </span>
          ) : (
            <span className="truncate text-sm">{t("personPlaceholder")}</span>
          )}
          <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(var(--radix-popover-trigger-width),calc(100vw-2rem))] min-w-72 p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={query} onValueChange={setQuery} placeholder={t("personSearch")} />
          <CommandList>
            {state.status === "loading" ? (
              <p className="px-3 py-4 text-center text-muted-foreground text-sm" role="status">
                {t("personLoading")}
              </p>
            ) : state.status === "error" ? (
              <div className="space-y-2 px-3 py-4 text-center text-sm" role="alert">
                <p className="text-destructive">{t("personError")}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                  {t("retry")}
                </Button>
              </div>
            ) : (
              <>
                <CommandEmpty>{t("personEmpty")}</CommandEmpty>
                <CommandGroup>
                  {state.items.map((candidate) => {
                    const picked = toPicked(candidate);
                    const conflicts = slotSections ? directorConflicts(candidate.director_section_ids, slotSections) : [];
                    return (
                      <CommandItem
                        key={candidate.user_id}
                        value={candidate.user_id}
                        disabled={conflicts.length > 0}
                        onSelect={() => {
                          onChange(picked);
                          setOpen(false);
                        }}
                        className="items-start"
                      >
                        <Check
                          className={cn("mt-0.5 size-4", value?.user_id === candidate.user_id ? "opacity-100" : "opacity-0")}
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{picked.name}</span>
                          <span className="block truncate text-muted-foreground text-xs">{picked.sub}</span>
                          {conflicts.length > 0 ? (
                            <span className="mt-0.5 flex items-center gap-1 text-warning text-xs">
                              <AlertCircle className="size-3" aria-hidden />
                              {t("personDirects", {
                                sections: conflicts.map((s) => sectionLabel(coverage, s)).join(", "),
                              })}
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-muted-foreground text-xs">
                          {candidate.assignment_ids.length > 0
                            ? t("personScopes", { count: candidate.assignment_ids.length })
                            : t("personFree")}
                        </span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </>
            )}
          </CommandList>
          <p className="flex items-start gap-1.5 border-t px-3 py-2 text-muted-foreground text-xs">
            <Info className="mt-0.5 size-3 shrink-0" aria-hidden />
            {state.truncated ? t("personTruncated") : t("personFooter")}
          </p>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** Club with search over every club of the field (no page cap). */
export function ClubCombobox({
  id,
  coverage,
  value,
  onChange,
  invalid,
}: {
  id: string;
  coverage: CoordinationFieldCoverage;
  value: number | null;
  onChange: (clubId: number) => void;
  invalid?: boolean;
}) {
  const t = useTranslations("coordination.assign");
  const [open, setOpen] = useState(false);
  const clubs = clubsOf(coverage.sections);
  const selected = clubs.find((club) => club.club_id === value) ?? null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          className={cn(TRIGGER, !selected && "text-muted-foreground")}
        >
          <span className="truncate text-sm">{selected ? selected.club_name : t("clubPlaceholder")}</span>
          <ChevronsUpDown className="ml-2 size-3.5 shrink-0 opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(var(--radix-popover-trigger-width),calc(100vw-2rem))] min-w-72 p-0" align="start">
        <Command>
          <CommandInput placeholder={t("clubSearch")} />
          <CommandList>
            <CommandEmpty>{t("clubEmpty")}</CommandEmpty>
            <CommandGroup>
              {clubs.map((club) => {
                const district = districtName(coverage, club.district_id);
                return (
                  <CommandItem
                    key={club.club_id}
                    value={`${club.club_name} ${district} ${club.club_id}`}
                    onSelect={() => {
                      onChange(club.club_id);
                      setOpen(false);
                    }}
                  >
                    <Check className={cn("size-4", value === club.club_id ? "opacity-100" : "opacity-0")} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{club.club_name}</span>
                      <span className="block truncate text-muted-foreground text-xs">{district}</span>
                    </span>
                    <span className="shrink-0 text-muted-foreground text-xs">
                      {t("clubSections", { count: club.sections.length })}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
