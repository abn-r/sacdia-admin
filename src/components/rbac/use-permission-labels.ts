"use client";

import { useCallback, useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";
import type { PermissionAreaId, PermissionRow } from "@/lib/rbac/permission-areas";

function humanize(value: string): string {
  const text = value.replace(/[-_]+/g, " ").trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : value;
}

/**
 * Words for permission keys: area, resource and action names in the active
 * locale, with the raw key humanized when a new key has no label yet.
 */
export function usePermissionLabels() {
  const t = useTranslations();
  const read = useCallback(
    (key: string): string | null => {
      const translator = t as unknown as ((k: string) => string) & { has: (k: string) => boolean };
      return translator.has(key) ? translator(key) : null;
    },
    [t],
  );

  return useMemo(() => {
    const area = (id: PermissionAreaId) => read(`admin.roles.labels.areas.${id}`) ?? humanize(id);
    const resource = (name: string) =>
      read(`admin.roles.labels.resources.${name}`) ?? read(`rbac.permissionGroups.${name}`) ?? humanize(name);
    const action = (name: string) => read(`admin.roles.labels.actions.${name}`) ?? humanize(name);
    /** «Clubes · Ver» */
    const permission = (row: Pick<PermissionRow, "resource" | "action">) =>
      `${resource(row.resource)} · ${action(row.action)}`;
    return { area, resource, action, permission };
  }, [read]);
}

/** «20 nov» (same year) or «20 nov 2025», in the panel's display time zone. */
export function useShortDate() {
  const format = useFormatter();
  return useCallback(
    (iso: string | null | undefined): string => {
      if (!iso) return "";
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return "";
      const now = new Date();
      const sameYear =
        new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: SACDIA_DISPLAY_TIMEZONE }).format(date) ===
        new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: SACDIA_DISPLAY_TIMEZONE }).format(now);
      return format.dateTime(date, {
        day: "numeric",
        month: "short",
        ...(sameYear ? {} : { year: "numeric" }),
        timeZone: SACDIA_DISPLAY_TIMEZONE,
      });
    },
    [format],
  );
}

export function useShortDateTime() {
  const format = useFormatter();
  return useCallback(
    (iso: string | null | undefined): string => {
      if (!iso) return "";
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return "";
      return format.dateTime(date, {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: SACDIA_DISPLAY_TIMEZONE,
      });
    },
    [format],
  );
}
