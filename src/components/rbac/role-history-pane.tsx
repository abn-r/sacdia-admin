"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { History, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { usePermissionLabels, useShortDateTime } from "@/components/rbac/use-permission-labels";
import { getRoleHistoryAction } from "@/lib/rbac/actions";
import { splitPermissionKey } from "@/lib/rbac/permission-areas";
import type { Paginated, RoleHistoryEntry } from "@/lib/rbac/types";

const PAGE_SIZE = 20;

export function RoleHistoryPane({ roleId, auditHref }: { roleId: string; auditHref: string | null }) {
  const t = useTranslations("admin.roles.history");
  const labels = usePermissionLabels();
  const dateTime = useShortDateTime();
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [loaded, setLoaded] = useState<{
    key: string;
    result: Awaited<ReturnType<typeof getRoleHistoryAction>>;
  } | null>(null);
  const requestKey = `${roleId}|${page}|${attempt}`;
  const state: { status: "loading" } | { status: "error"; message: string } | { status: "ok"; data: Paginated<RoleHistoryEntry> } =
    !loaded || loaded.key !== requestKey
      ? { status: "loading" }
      : loaded.result.ok
        ? { status: "ok", data: loaded.result.data }
        : { status: "error", message: loaded.result.error };

  useEffect(() => {
    let cancelled = false;
    void getRoleHistoryAction(roleId, { page, limit: PAGE_SIZE }).then((result) => {
      if (!cancelled) setLoaded({ key: requestKey, result });
    });
    return () => {
      cancelled = true;
    };
  }, [roleId, page, requestKey]);

  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label={t("loading")}>
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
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
  if (total === 0) {
    return <EmptyState icon={History} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  const permissionName = (key: string) => {
    const { resource, action } = splitPermissionKey(key);
    return labels.permission({ resource, action });
  };

  return (
    <div className="flex flex-col gap-3">
      {auditHref ? (
        <Link href={auditHref} className="self-start text-primary text-sm underline-offset-4 hover:underline">
          {t("auditLink")}
        </Link>
      ) : null}
      <ul className="divide-y">
        {items.map((entry) => {
          const expanded = open.has(entry.audit_log_id);
          const hasDetail = entry.added.length + entry.removed.length > 0 || entry.description !== null;
          const summary =
            entry.entity_type === "roles" && entry.action === "CREATED"
              ? t("created")
              : entry.entity_type === "roles" && entry.action === "DELETED"
                ? t("deactivated")
                : [
                    entry.added.length ? t("gains", { count: entry.added.length }) : "",
                    entry.removed.length ? t("losses", { count: entry.removed.length }) : "",
                    entry.description ? t("descriptionChanged") : "",
                  ]
                    .filter(Boolean)
                    .join(", ");
          return (
            <li key={entry.audit_log_id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-sm">
                  <b className="font-medium">{entry.actor?.name ?? t("system")}</b> · {summary}
                </span>
                <time dateTime={entry.at} className="ml-auto text-muted-foreground text-xs tabular-nums">
                  {dateTime(entry.at)}
                </time>
              </div>
              {hasDetail ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-expanded={expanded}
                    onClick={() =>
                      setOpen((prev) => {
                        const next = new Set(prev);
                        if (next.has(entry.audit_log_id)) next.delete(entry.audit_log_id);
                        else next.add(entry.audit_log_id);
                        return next;
                      })
                    }
                  >
                    {expanded ? t("hideDetail") : t("showDetail")}
                  </Button>
                  {expanded ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {entry.added.map((item) => (
                          <span
                            key={`a-${item.permission_id}`}
                            title={item.permission_name}
                            className="inline-flex h-6 items-center gap-1 rounded-md bg-primary-soft px-2 text-primary-soft-foreground text-xs"
                          >
                            <Plus className="size-3" aria-hidden />
                            {permissionName(item.permission_name)}
                          </span>
                        ))}
                        {entry.removed.map((item) => (
                          <span
                            key={`r-${item.permission_id}`}
                            title={item.permission_name}
                            className="inline-flex h-6 items-center gap-1 rounded-md border border-dashed px-2 text-muted-foreground text-xs"
                          >
                            <Minus className="size-3" aria-hidden />
                            {permissionName(item.permission_name)}
                          </span>
                        ))}
                      </div>
                      {entry.description ? (
                        <dl className="space-y-1 text-xs">
                          <div>
                            <dt className="inline font-medium">{t("before")}: </dt>
                            <dd className="inline text-muted-foreground">{entry.description.before ?? t("empty")}</dd>
                          </div>
                          <div>
                            <dt className="inline font-medium">{t("after")}: </dt>
                            <dd className="inline text-muted-foreground">{entry.description.after ?? t("empty")}</dd>
                          </div>
                        </dl>
                      ) : null}
                    </div>
                  ) : null}
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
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
