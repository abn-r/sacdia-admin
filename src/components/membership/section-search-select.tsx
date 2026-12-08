"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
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
import { searchClubSectionOptions, type ReviewSectionOption } from "@/lib/membership/section-options";

/** Minimal shape the picker needs; `mode` is optional for callers that default it. */
type PickerOption = Pick<ReviewSectionOption, "club_section_id" | "label"> & {
  mode?: ReviewSectionOption["mode"] | undefined;
  pending?: number | undefined;
};

const SEARCH_DEBOUNCE_MS = 300;
const ALL_VALUE = "all";

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Labels are `club · type`; the combobox shows club → sections. */
function splitLabel(label: string): { club: string; type: string } {
  const index = label.indexOf(" · ");
  return index < 0
    ? { club: label, type: label }
    : { club: label.slice(0, index), type: label.slice(index + 3) };
}

export interface SectionSearchSelectProps {
  id: string;
  /** Selected section id, or "all" for the coordinator aggregate queue. */
  value: number | typeof ALL_VALUE;
  /** Options known up front (first page of clubs, own grants, coordinator scope). */
  options: PickerOption[];
  /** Offer the "all my sections" entry first. */
  allLabel?: string | undefined;
  placeholder: string;
  onChange: (value: number | typeof ALL_VALUE) => void;
}

/**
 * Searchable club → section picker for approvers who reach every club. The
 * term is debounced and sent to `GET /clubs?search=` so no club hides behind
 * the first page; known options matching the term are kept (they carry their own
 * review mode) and the server results are appended.
 */
export function SectionSearchSelect({
  id,
  value,
  options,
  allLabel,
  placeholder,
  onChange,
}: SectionSearchSelectProps) {
  const t = useTranslations("membership.client");
  const tFinding = useTranslations("queues.kit.finding");
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [picked, setPicked] = useState<PickerOption | null>(null);
  const debounced = useDebounced(term.trim(), SEARCH_DEBOUNCE_MS);
  const searching = debounced.length > 0;

  const remote = useQuery<PickerOption[], Error>({
    queryKey: ["membership", "section-search", debounced],
    queryFn: () => searchClubSectionOptions(debounced),
    enabled: open && searching,
    staleTime: 30_000,
  });

  const visible = useMemo(() => {
    if (!searching) return options;
    const needle = debounced.toLowerCase();
    const merged = new Map<number, PickerOption>();
    for (const option of options) {
      if (option.label.toLowerCase().includes(needle)) merged.set(option.club_section_id, option);
    }
    for (const option of remote.data ?? []) {
      if (!merged.has(option.club_section_id)) merged.set(option.club_section_id, option);
    }
    return [...merged.values()];
  }, [options, remote.data, debounced, searching]);

  const groups = useMemo(() => {
    const byClub = new Map<string, PickerOption[]>();
    for (const option of visible) {
      const { club } = splitLabel(option.label);
      byClub.set(club, [...(byClub.get(club) ?? []), option]);
    }
    return [...byClub.entries()];
  }, [visible]);

  const selectedLabel =
    value === ALL_VALUE
      ? (allLabel ?? null)
      : ((options.find((o) => o.club_section_id === value) ?? picked)?.label ?? null);

  const waiting = searching && (term.trim() !== debounced || remote.isFetching);

  function select(next: number | typeof ALL_VALUE, option?: PickerOption) {
    if (option) setPicked(option);
    onChange(next);
    setOpen(false);
    setTerm("");
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setTerm("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("h-9 w-full justify-between px-3 font-normal", !selectedLabel && "text-muted-foreground")}
        >
          <span className="truncate text-sm">{selectedLabel ?? placeholder}</span>
          <ChevronsUpDown className="ml-2 size-3.5 shrink-0 text-muted-foreground opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        {/* Server-side filtering: cmdk must not re-filter what the API returned. */}
        <Command shouldFilter={false}>
          <CommandInput
            value={term}
            onValueChange={setTerm}
            placeholder={t("section_search_placeholder")}
          />
          <CommandList>
            {allLabel && !searching && (
              <CommandGroup>
                <CommandItem value={ALL_VALUE} onSelect={() => select(ALL_VALUE)}>
                  {allLabel}
                  <Check
                    className={cn("ml-auto size-3.5", value === ALL_VALUE ? "opacity-100" : "opacity-0")}
                  />
                </CommandItem>
              </CommandGroup>
            )}

            {groups.map(([club, sections]) => (
              <CommandGroup key={club} heading={club}>
                {sections.map((option) => (
                  <CommandItem
                    key={option.club_section_id}
                    value={String(option.club_section_id)}
                    onSelect={() => select(option.club_section_id, option)}
                  >
                    {/* flex-1: CommandItem appends its own hidden ml-auto icon, which would split the free space. */}
                    <span className="min-w-0 flex-1 truncate">{splitLabel(option.label).type}</span>
                    {option.pending ? (
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {tFinding("pending", { count: option.pending })}
                      </span>
                    ) : null}
                    <Check
                      className={cn(
                        "size-3.5",
                        value === option.club_section_id ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}

            {waiting && (
              <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground" role="status">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                {t("section_search_loading")}
              </div>
            )}
            {!waiting && remote.isError && (
              <div role="alert" className="py-4 text-center text-sm text-destructive">
                {t("section_search_error")}
              </div>
            )}
            {!waiting && !remote.isError && visible.length === 0 && (
              <CommandEmpty>{t("section_search_empty")}</CommandEmpty>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
