"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronsUpDown, X, Loader2 } from "lucide-react";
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { listClubSections, type ClubSection } from "@/lib/api/clubs";

// ─── Re-export for consumers ───────────────────────────────────────────────────

/** Alias kept in sync with the backend ClubSection type. */
export type ClubSectionListItem = ClubSection;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * `listClubSections` returns either a bare array or a paginated envelope
 * `{ data: ClubSection[], ... }`. Normalize both shapes.
 */
function parseSectionList(payload: unknown): ClubSectionListItem[] {
  if (Array.isArray(payload)) return payload as ClubSectionListItem[];
  if (payload && typeof payload === "object") {
    const envelope = payload as { data?: unknown };
    if (Array.isArray(envelope.data)) return envelope.data as ClubSectionListItem[];
  }
  return [];
}

function clubSectionLabel(section: ClubSectionListItem): string {
  return (
    section.club_types?.name?.trim() ||
    section.club_type?.name?.trim() ||
    ""
  );
}

/**
 * Maps a sectionTypeKey string to the corresponding `club_type_id` integer.
 *
 * Convention confirmed in enroll-club-dialog.tsx:
 *   1 = Aventureros (adventurers)
 *   2 = Conquistadores (pathfinders)
 *   3 = Guías Mayores (master_guilds)
 */
const SECTION_TYPE_KEY_TO_ID: Record<string, number> = {
  adventurers: 1,
  pathfinders: 2,
  master_guilds: 3,
};

// ─── Props ────────────────────────────────────────────────────────────────────

export interface ClubSectionSelectProps {
  /** When null/undefined, the selector is disabled with a "select a club first" placeholder */
  clubId: number | null;
  value: number | null;
  onChange: (sectionId: number | null, section?: ClubSectionListItem) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /**
   * Filter by section type key: 'adventurers' | 'pathfinders' | 'master_guilds'.
   * Applied client-side by mapping to club_type_id (1, 2, 3).
   */
  sectionTypeKey?: string;
  /** Filter by club_type_id directly (alternative to sectionTypeKey) */
  clubTypeId?: number;
  activeOnly?: boolean;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ClubSectionSelect({
  clubId,
  value,
  onChange,
  placeholder,
  disabled = false,
  className,
  sectionTypeKey,
  clubTypeId,
  activeOnly,
}: ClubSectionSelectProps) {
  const t = useTranslations("selectors.clubSection");
  const [open, setOpen] = useState(false);
  // Lazy load: only enable the query once the popover has been opened at least once.
  const [hasOpened, setHasOpened] = useState(false);
  const previousClubId = useRef<number | null>(clubId ?? null);
  const [fetchedSections, setFetchedSections] = useState<ClubSectionListItem[]>([]);
  // Which request last finished, and how. Loading and error derive from it
  // during render, so the effect only sets state once the request settles.
  const [settled, setSettled] = useState<{ key: string; error: Error | null } | null>(
    null,
  );

  // Reset value when clubId changes after the initial mount.
  // This preserves URL-hydrated default section values in GET filter forms.
  useEffect(() => {
    const nextClubId = clubId ?? null;
    if (previousClubId.current === nextClubId) return;

    previousClubId.current = nextClubId;
    onChange(null);
  }, [clubId, onChange]);

  const isDisabled = disabled || clubId == null;

  const requestKey =
    clubId != null && (hasOpened || value != null)
      ? `${clubId}:${activeOnly === false ? "all" : "active"}`
      : null;

  useEffect(() => {
    if (requestKey === null || clubId == null) return;

    let cancelled = false;

    listClubSections(clubId, { includeInactive: activeOnly === false })
      .then((payload) => {
        if (cancelled) return;
        setFetchedSections(parseSectionList(payload));
        setSettled({ key: requestKey, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setSettled({
          key: requestKey,
          error: error instanceof Error ? error : new Error(t("loadError")),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [activeOnly, clubId, requestKey, t]);

  const loading = requestKey !== null && settled?.key !== requestKey;
  const fetchError =
    requestKey !== null && settled?.key === requestKey ? settled.error : null;

  // Resolve the effective club_type_id filter (sectionTypeKey takes precedence).
  const effectiveClubTypeId: number | undefined =
    sectionTypeKey !== undefined
      ? SECTION_TYPE_KEY_TO_ID[sectionTypeKey]
      : clubTypeId;

  // Apply optional filters.
  // Without a club there is nothing to list, whatever an earlier club loaded.
  const sections: ClubSectionListItem[] = (clubId == null ? [] : fetchedSections).filter((s) => {
    if (activeOnly && s.active === false) return false;
    if (effectiveClubTypeId !== undefined && s.club_type_id !== effectiveClubTypeId) return false;
    return true;
  });

  const error = fetchError
    ? fetchError instanceof Error
      ? fetchError.message
      : t("loadError")
    : null;

  function handleOpenChange(nextOpen: boolean) {
    if (isDisabled) return;
    setOpen(nextOpen);
    if (nextOpen && !hasOpened) setHasOpened(true);
  }

  const selected = sections.find((s) => s.club_section_id === value) ?? null;

  function handleSelect(sectionId: number) {
    const section = fetchedSections.find((s) => s.club_section_id === sectionId);
    if (sectionId === value) {
      onChange(null);
    } else {
      onChange(sectionId, section);
    }
    setOpen(false);
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    onChange(null);
  }

  const triggerPlaceholder =
    clubId == null
      ? t("placeholderNoClub")
      : placeholder ?? t("placeholder");

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={triggerPlaceholder}
          disabled={isDisabled}
          className={cn(
            "h-9 w-full justify-between px-3 font-normal",
            !selected && "text-muted-foreground",
            className,
          )}
        >
          {selected ? (
            <span className="truncate text-sm">
              {clubSectionLabel(selected)}
            </span>
          ) : (
            <span className="truncate text-sm">{triggerPlaceholder}</span>
          )}

          <span className="ml-2 flex shrink-0 items-center gap-0.5">
            {selected && !isDisabled && (
              <span
                role="button"
                aria-label={t("clearSelection")}
                onClick={handleClear}
                className="rounded p-0.5 hover:bg-muted"
              >
                <X className="size-3.5 text-muted-foreground" />
              </span>
            )}
            <ChevronsUpDown className="size-3.5 text-muted-foreground opacity-50" />
          </span>
        </Button>
      </PopoverTrigger>

      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder={t("searchPlaceholder")} />
          <CommandList>
            {loading && (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                {t("loading")}
              </div>
            )}

            {!loading && error && (
              <div className="py-6 text-center text-sm text-destructive">
                {error}
              </div>
            )}

            {!loading && !error && sections.length === 0 && (
              <CommandEmpty>{t("empty")}</CommandEmpty>
            )}

            {!loading && !error && sections.length > 0 && (
              <CommandGroup>
                {sections.map((section) => {
                  const label = clubSectionLabel(section);
                  return (
                    <CommandItem
                      key={section.club_section_id}
                      value={`${label} ${section.club_section_id}`}
                      onSelect={() => handleSelect(section.club_section_id)}
                    >
                      <span className="truncate">{label}</span>

                      <Check
                        className={cn(
                          "ml-auto size-3.5 shrink-0",
                          value === section.club_section_id
                            ? "opacity-100"
                            : "opacity-0",
                        )}
                      />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
