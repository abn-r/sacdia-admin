"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { useShortDate } from "@/components/rbac/use-permission-labels";
import { getRoleHoldersAction } from "@/lib/rbac/actions";
import type { Paginated, RoleHolder } from "@/lib/rbac/types";

const PAGE_SIZE = 20;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

export function RoleHoldersPane({ roleId, isClubRole, roleName }: { roleId: string; isClubRole: boolean; roleName: string }) {
  const t = useTranslations("admin.roles.holders");
  const date = useShortDate();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [loaded, setLoaded] = useState<{
    key: string;
    result: Awaited<ReturnType<typeof getRoleHoldersAction>>;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${roleId}|${debounced}|${page}|${attempt}`;
  const state: { status: "loading" } | { status: "error"; message: string } | { status: "ok"; data: Paginated<RoleHolder> } =
    !loaded || loaded.key !== requestKey
      ? { status: "loading" }
      : loaded.result.ok
        ? { status: "ok", data: loaded.result.data }
        : { status: "error", message: loaded.result.error };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    void getRoleHoldersAction(roleId, { q: debounced, page, limit: PAGE_SIZE }).then((result) => {
      if (!cancelled) setLoaded({ key: requestKey, result });
    });
    return () => {
      cancelled = true;
    };
  }, [roleId, debounced, page, requestKey]);

  const search = (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("searchPlaceholder")}
        aria-label={t("searchPlaceholder")}
        className="pl-8"
      />
    </div>
  );

  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label={t("loading")}>
        {search}
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className="flex flex-col items-start gap-2" role="alert">
        <p className="text-sm">{state.message}</p>
        <Button type="button" variant="outline" onClick={() => setAttempt((n) => n + 1)}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  const { items, total } = state.data;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (total === 0 && !debounced) {
    return (
      <EmptyState
        icon={Users}
        title={t("emptyTitle")}
        description={t(isClubRole ? "emptyClub" : "emptyGlobal")}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {search}
      {items.length === 0 ? (
        <EmptyState icon={Search} variant="no-results" title={t("noMatchTitle")} description={t("noMatchDescription")} />
      ) : (
        <ul className="divide-y" aria-label={t("listLabel", { role: roleName })}>
          {items.map((person) => (
            <li key={person.user_id} className="flex flex-wrap items-center gap-3 py-2.5">
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-muted-foreground text-xs"
              >
                {initials(person.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-sm">{person.name}</p>
                <p className="truncate text-muted-foreground text-xs">{person.email ?? t("noEmail")}</p>
                {person.assignments.some((item) => item.kind === "club") ? (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {person.assignments.map((item, index) =>
                      item.kind === "club" ? (
                        <span
                          key={`${item.club_id}-${item.section_id ?? index}`}
                          className="rounded-md bg-muted px-1.5 py-0.5 text-xs"
                        >
                          {[item.club_name, item.club_type_name, item.year_name].filter(Boolean).join(" · ")}
                          {item.status === "pending" ? ` · ${t("pending")}` : ""}
                        </span>
                      ) : null,
                    )}
                  </div>
                ) : null}
              </div>
              {person.since ? (
                <time dateTime={person.since} className="text-muted-foreground text-xs tabular-nums">
                  {t("since", { date: date(person.since) })}
                </time>
              ) : null}
              <Link
                href={`/dashboard/users/${encodeURIComponent(person.user_id)}`}
                className="text-primary text-xs underline-offset-4 hover:underline"
                aria-label={t("seeInUsersAria", { name: person.name })}
              >
                {t("seeInUsers")}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > PAGE_SIZE ? (
        <nav className="flex items-center justify-between gap-2" aria-label={t("paginationLabel")}>
          <span className="text-muted-foreground text-xs">{t("page", { page, pages, total })}</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>
              {t("previous")}
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((n) => n + 1)}>
              {t("next")}
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
