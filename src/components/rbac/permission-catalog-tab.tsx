"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Info, Key, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { usePermissionLabels } from "@/components/rbac/use-permission-labels";
import { useRoleLabel } from "@/lib/auth/role-labels";
import { activePermissionMap } from "@/lib/rbac/role-permission-diff";
import { buildPermissionRows, groupRowsByArea } from "@/lib/rbac/permission-areas";
import type { Permission, Role } from "@/lib/rbac/types";

const MAX_CHIPS = 4;

/** Read-only: keys come from the code, so nothing is created or edited here. */
export function PermissionCatalogTab({ permissions, roles }: { permissions: Permission[]; roles: Role[] }) {
  const t = useTranslations("admin.roles.catalog");
  const labels = usePermissionLabels();
  const roleLabel = useRoleLabel();
  const [query, setQuery] = useState("");
  const [areaFilter, setAreaFilter] = useState("");

  const rows = useMemo(() => buildPermissionRows(permissions), [permissions]);
  const holders = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const role of roles) {
      if (!role.active) continue;
      for (const id of activePermissionMap(role).keys()) {
        const list = map.get(id) ?? [];
        list.push(roleLabel(role.role_name));
        map.set(id, list);
      }
    }
    return map;
  }, [roles, roleLabel]);

  const q = query.trim().toLowerCase();
  const filtered = rows.filter(
    (row) =>
      (!areaFilter || row.areaId === areaFilter) &&
      (!q || labels.permission(row).toLowerCase().includes(q) || row.key.toLowerCase().includes(q)),
  );
  const groups = groupRowsByArea(filtered);
  const allGroups = groupRowsByArea(rows);

  if (rows.length === 0) {
    return <EmptyState icon={Key} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-start gap-2 text-muted-foreground text-sm">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{t("note")}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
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
        <NativeSelect aria-label={t("areaFilter")} value={areaFilter} onChange={(event) => setAreaFilter(event.target.value)}>
          <option value="">{t("allAreas")}</option>
          {allGroups.map((group) => (
            <option key={group.id} value={group.id}>
              {labels.area(group.id)}
            </option>
          ))}
        </NativeSelect>
        <span className="ml-auto text-muted-foreground text-sm tabular-nums">{t("count", { count: filtered.length })}</span>
      </div>
      {groups.length === 0 ? (
        <EmptyState icon={Search} variant="no-results" title={t("noMatchTitle")} description={t("noMatchDescription")} />
      ) : (
        <Table aria-label={t("tableLabel")}>
          <TableHeader>
            <TableRow>
              <TableHead>{t("cols.permission")}</TableHead>
              <TableHead className="text-right">{t("cols.roles")}</TableHead>
              <TableHead>{t("cols.who")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((group) => (
              <FragmentRows key={group.id} title={labels.area(group.id)} count={group.rows.length}>
                {group.rows.map((row) => {
                  const who = holders.get(row.id) ?? [];
                  return (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2 font-medium">
                          {labels.permission(row)}
                          {row.sensitive ? (
                            <span className="rounded-md bg-warning/15 px-1.5 text-2xs text-warning-foreground dark:text-warning">
                              {t("tagSensitive")}
                            </span>
                          ) : row.destructive ? (
                            <span className="rounded-md bg-destructive/10 px-1.5 text-2xs text-destructive">
                              {t("tagDelete")}
                            </span>
                          ) : null}
                        </div>
                        <div className="font-mono text-muted-foreground text-xs">{row.key}</div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{who.length}</TableCell>
                      <TableCell className="max-w-md whitespace-normal text-muted-foreground text-xs">
                        {who.length === 0
                          ? t("noRole")
                          : who.slice(0, MAX_CHIPS).join(", ") +
                            (who.length > MAX_CHIPS ? ` ${t("andMore", { count: who.length - MAX_CHIPS })}` : "")}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </FragmentRows>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

function FragmentRows({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <>
      <TableRow className="bg-muted/40 hover:bg-muted/40">
        <TableCell colSpan={3} className="font-semibold text-sm">
          {title} <span className="ml-1 font-normal text-muted-foreground tabular-nums">{count}</span>
        </TableCell>
      </TableRow>
      {children}
    </>
  );
}
