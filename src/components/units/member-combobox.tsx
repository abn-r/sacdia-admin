"use client";

import { useEffect, useState } from "react";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  listClubMembers,
  listNormalizedClubSectionMembers,
} from "@/lib/api/clubs";
import type { ClubSectionMember } from "@/lib/api/clubs";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface MemberComboboxProps {
  /** Club to scope the member list to */
  clubId: number;
  /** Optional section to scope the member list to */
  sectionId?: number;
  /** Currently selected user_id (controlled) */
  value: string;
  /** Called with the selected user_id, or empty string when cleared */
  onChange: (userId: string) => void;
  /** Placeholder text shown when nothing is selected. Defaults to the translated "searchPlaceholder" key. */
  placeholder?: string;
  /** Whether the combobox is disabled */
  disabled?: boolean;
  /** user_ids to exclude from the list */
  excludeUserIds?: string[];
  /** Shared member list — pass it in to avoid redundant fetches across multiple instances */
  members?: ClubSectionMember[];
  /** Called when members finish loading (so parent can share the list) */
  onMembersLoaded?: (members: ClubSectionMember[]) => void;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function MemberCombobox({
  clubId,
  sectionId,
  value,
  onChange,
  placeholder,
  disabled = false,
  excludeUserIds,
  members: externalMembers,
  onMembersLoaded,
}: MemberComboboxProps) {
  const t = useTranslations("units_admin.memberCombobox");
  const [open, setOpen] = useState(false);
  // Delay enabling the query until the popover is opened at least once,
  // and only when no external list was provided.
  const [hasOpened, setHasOpened] = useState(false);
  const [fetchedMembers, setFetchedMembers] = useState<ClubSectionMember[]>([]);
  // Which request last finished, and how. Loading and error derive from it
  // during render, so the effect only sets state once the request settles.
  const [settled, setSettled] = useState<{ key: string; error: Error | null } | null>(
    null,
  );

  const requestKey =
    externalMembers === undefined && hasOpened ? `${clubId}:${sectionId ?? ""}` : null;

  useEffect(() => {
    if (requestKey === null) return;

    let cancelled = false;

    const loadMembers = sectionId
      ? listNormalizedClubSectionMembers(clubId, sectionId, { active: true })
      : listClubMembers(clubId);

    loadMembers
      .then((data) => {
        if (cancelled) return;
        onMembersLoaded?.(data);
        setFetchedMembers(data);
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
  }, [clubId, onMembersLoaded, requestKey, sectionId, t]);

  const loading = requestKey !== null && settled?.key !== requestKey;
  const fetchError =
    requestKey !== null && settled?.key === requestKey ? settled.error : null;

  const members: ClubSectionMember[] = externalMembers ?? fetchedMembers;
  const error = fetchError
    ? fetchError instanceof Error
      ? fetchError.message
      : t("loadError")
    : null;

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen && !hasOpened) setHasOpened(true);
  }

  const filteredMembers = excludeUserIds?.length
    ? members.filter((m) => !excludeUserIds.includes(m.user_id))
    : members;

  const selected = members.find((m) => m.user_id === value) ?? null;

  function handleSelect(memberId: string) {
    onChange(memberId === value ? "" : memberId);
    setOpen(false);
  }

  function handleClear(e: React.MouseEvent) {
    e.stopPropagation();
    onChange("");
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "h-9 w-full justify-between px-3 font-normal",
            !selected && "text-muted-foreground",
          )}
        >
          {selected ? (
            <span className="flex min-w-0 items-center gap-2">
              <Avatar size="sm">
                {selected.picture_url && (
                  <AvatarImage src={selected.picture_url} alt={selected.name} />
                )}
                <AvatarFallback className="text-2xs">
                  {getInitials(selected.name)}
                </AvatarFallback>
              </Avatar>
              <span className="min-w-0">
                <span className="block truncate text-sm">{selected.name}</span>
                {selected.current_class_name && (
                  <span className="block truncate text-2xs text-muted-foreground">
                    {selected.current_class_name}
                  </span>
                )}
              </span>
            </span>
          ) : (
            <span className="truncate text-sm">
              {placeholder ?? t("searchPlaceholder")}
            </span>
          )}

          <span className="ml-2 flex shrink-0 items-center gap-0.5">
            {selected && !disabled && (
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

            {!loading && !error && filteredMembers.length === 0 && (
              <CommandEmpty>{t("empty")}</CommandEmpty>
            )}

            {!loading && !error && filteredMembers.length > 0 && (
              <CommandGroup>
                {filteredMembers.map((member) => (
                  <CommandItem
                    key={member.user_id}
                    value={[member.name, member.current_class_name, member.user_id]
                      .filter(Boolean)
                      .join(" ")}
                    onSelect={() => handleSelect(member.user_id)}
                  >
                    <Avatar size="sm">
                      {member.picture_url && (
                        <AvatarImage
                          src={member.picture_url}
                          alt={member.name}
                        />
                      )}
                      <AvatarFallback className="text-2xs">
                        {getInitials(member.name)}
                      </AvatarFallback>
                    </Avatar>

                    <span className="min-w-0">
                      <span className="block truncate">{member.name}</span>
                      {member.current_class_name && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {member.current_class_name}
                        </span>
                      )}
                    </span>

                    <Check
                      className={cn(
                        "ml-auto size-3.5 shrink-0",
                        value === member.user_id ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
