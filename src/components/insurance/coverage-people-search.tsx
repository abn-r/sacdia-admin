"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AlertCircle, ChevronRight } from "lucide-react";

import { usePersonRoleLabel } from "@/components/insurance/coverage-person";
import { PersonStatusBadge, usePersonStatusLabel } from "@/components/insurance/person-status-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  searchInsurancePeople,
  type InsurancePersonSearchResult,
} from "@/lib/api/insurance-coverage";
import { clubCoverageHref } from "@/lib/insurance/coverage";

export const PEOPLE_SEARCH_DEBOUNCE_MS = 300;
export const PEOPLE_SEARCH_MIN_CHARS = 2;
export const PEOPLE_SEARCH_VISIBLE = 6;

export type PeopleSearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "done"; results: InsurancePersonSearchResult[] };

/**
 * People of the territory whose name matches (B3), debounced and from two
 * characters. `localFieldId` narrows it to the picked field.
 */
export function usePeopleSearch(query: string, localFieldId: number | null) {
  const term = query.trim();
  const active = term.length >= PEOPLE_SEARCH_MIN_CHARS;
  const key = `${term}|${localFieldId ?? ""}`;
  const [state, setState] = useState<{ key: string; value: PeopleSearchState }>({
    key: "",
    value: { status: "idle" },
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setState({ key, value: { status: "loading" } });
      searchInsurancePeople(term, localFieldId).then(
        (results) => {
          if (!cancelled) setState({ key, value: { status: "done", results } });
        },
        () => {
          if (!cancelled) setState({ key, value: { status: "error" } });
        },
      );
    }, PEOPLE_SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [active, key, term, localFieldId, attempt]);

  const value: PeopleSearchState = !active
    ? { status: "idle" }
    : state.key === key
      ? state.value
      : { status: "loading" };
  return { state: value, retry: () => setAttempt((n) => n + 1) };
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** «Personas que coinciden»: up to six rows, then «Ver las N». A row opens that person in their club. */
export function CoveragePeopleGroup({
  state,
  onRetry,
}: {
  state: PeopleSearchState;
  onRetry: () => void;
}) {
  const t = useTranslations("insurance_coverage.people");
  const tp = useTranslations("insurance_coverage.person");
  const personRole = usePersonRoleLabel();
  const statusLabel = usePersonStatusLabel();
  const [expandedFor, setExpandedFor] = useState<InsurancePersonSearchResult[] | null>(null);

  if (state.status === "idle") return null;
  if (state.status === "loading") {
    return (
      <p role="status" className="text-muted-foreground text-sm">
        {t("searching")}
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <p role="alert" className="flex flex-wrap items-center gap-2 text-sm">
        <AlertCircle aria-hidden className="size-4 shrink-0 text-destructive" />
        <span>{t("error")}</span>
        <Button type="button" variant="link" size="xs" className="h-auto px-0" onClick={onRetry}>
          {t("retry")}
        </Button>
      </p>
    );
  }
  const found = state.results;
  if (found.length === 0) return null;
  const expanded = expandedFor === found;
  const shown = expanded ? found : found.slice(0, PEOPLE_SEARCH_VISIBLE);

  return (
    <section aria-labelledby="coverage-people-h" className="space-y-2">
      <h2 id="coverage-people-h" className="px-0.5 font-semibold text-foreground text-sm">
        {t("title")} <span className="font-normal text-muted-foreground tabular-nums">{found.length}</span>
      </h2>
      <div className="overflow-hidden rounded-xl bg-card shadow-card">
        <ul className="divide-y">
          {shown.map((person) => (
            <li key={`${person.user_id}-${person.section.club_section_id}`}>
              <Link
                href={clubCoverageHref(person.club.club_id, person.user_id)}
                aria-label={t("open", {
                  name: person.name,
                  status: statusLabel(person.status),
                  club: person.club.name,
                  section: person.section.club_type_name,
                })}
                className="flex min-h-14 items-center gap-3 px-4 py-2.5 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
              >
                <Avatar className="size-7">
                  {person.picture ? <AvatarImage src={person.picture} alt="" /> : null}
                  <AvatarFallback className="text-2xs">{initials(person.name)}</AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium text-foreground text-sm">{person.name}</span>
                  <span className="truncate text-muted-foreground text-xs">
                    {person.club.name} · {person.section.club_type_name} · {personRole(person)}
                    {person.is_staff ? ` · ${tp("staff")}` : ""}
                  </span>
                </span>
                <PersonStatusBadge status={person.status} />
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
        {found.length > shown.length ? (
          <div className="border-t px-4 py-2">
            <Button
              type="button"
              variant="link"
              size="sm"
              className="h-auto min-h-11 px-0 md:min-h-0"
              onClick={() => setExpandedFor(found)}
            >
              {t("seeAll", { count: found.length })}
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
