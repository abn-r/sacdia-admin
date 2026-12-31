"use client";

import { useCallback, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { AdminAuditLogItem } from "@/lib/api/audit-logs";
import {
  auditActorDisplay,
  auditGenericRawRoute,
  auditActorSubline,
  auditClientLabel,
  auditCodeWordKey,
  auditIsReactivable,
  auditSentence,
  maskAuditIdentifier,
} from "@/lib/audit/audit-event";
import { AUDIT_CATEGORIES, auditDayKey, auditDaysBetween } from "@/lib/audit/audit-filters";
import {
  auditKnownField,
  prettifyChangeField,
  type AuditChangeEntry,
  type AuditChangeValue,
} from "@/lib/audit/describe-audit-changes";
import { buildRoleTranslator } from "@/lib/auth/role-labels";
import { SACDIA_DISPLAY_TIMEZONE, localeToBcp47 } from "@/lib/format-locale";

export const AUDIT_TIME_ZONE = SACDIA_DISPLAY_TIMEZONE;

/** Every sentence of the audit screen that depends on a row, in the person's language. */
export function useAuditText() {
  const t = useTranslations("audit.screen");
  const tRoutes = useTranslations("audit.logs");
  const tRoles = useTranslations("roles");
  const translateRole = useMemo(() => buildRoleTranslator(tRoles), [tRoles]);
  const locale = useLocale();
  const bcp47 = localeToBcp47(locale);

  const timeFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(bcp47, {
        timeZone: AUDIT_TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
    [bcp47],
  );
  const secondsFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(bcp47, {
        timeZone: AUDIT_TIME_ZONE,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }),
    [bcp47],
  );

  const time = useCallback((iso: string) => timeFormat.format(new Date(iso)), [timeFormat]);
  const timeWithSeconds = useCallback((iso: string) => secondsFormat.format(new Date(iso)), [secondsFormat]);

  /** «jueves 17 dic» (no year). */
  const shortDate = useCallback(
    (day: string) => {
      const parts = new Intl.DateTimeFormat(bcp47, {
        timeZone: "UTC",
        weekday: "long",
        day: "numeric",
        month: "short",
      }).formatToParts(new Date(`${day}T12:00:00Z`));
      const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
      return `${pick("weekday")} ${pick("day")} ${pick("month").replace(/\.$/, "")}`.trim();
    },
    [bcp47],
  );

  /** «17 dic» (day and month only). */
  const dayMonth = useCallback(
    (day: string) => {
      const parts = new Intl.DateTimeFormat(bcp47, { timeZone: "UTC", day: "numeric", month: "short" }).formatToParts(
        new Date(`${day}T12:00:00Z`),
      );
      const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
      return `${pick("day")} ${pick("month").replace(/\.$/, "")}`.trim();
    },
    [bcp47],
  );

  const longDate = useCallback(
    (iso: string) =>
      new Intl.DateTimeFormat(bcp47, { timeZone: AUDIT_TIME_ZONE, day: "numeric", month: "long", year: "numeric" }).format(
        new Date(iso),
      ),
    [bcp47],
  );

  const dayLabel = useCallback(
    (day: string, today: string) => {
      const date = shortDate(day);
      const ago = auditDaysBetween(day, today);
      if (ago === 0) return t("day.today", { date });
      if (ago === 1) return t("day.yesterday", { date });
      return date.charAt(0).toUpperCase() + date.slice(1);
    },
    [shortDate, t],
  );

  /** «hoy a las 16:32», «ayer a las 18:20», «el 15 dic a las 09:44». */
  const whenPhrase = useCallback(
    (iso: string, today: string) => {
      const day = auditDayKey(iso, AUDIT_TIME_ZONE);
      const ago = auditDaysBetween(day, today);
      const at = time(iso);
      if (ago === 0) return t("sheet.whenToday", { time: at });
      if (ago === 1) return t("sheet.whenYesterday", { time: at });
      return t("sheet.whenOther", { date: dayMonth(day), time: at });
    },
    [dayMonth, t, time],
  );

  const codeWord = useCallback(
    (code: number | null | undefined): string | null => {
      const key = auditCodeWordKey(code);
      return key ? t(`code.${key}`) : null;
    },
    [t],
  );

  /** «401, credenciales incorrectas»; just the number when there is no word, null when no code. */
  const failDetail = useCallback(
    (code: number | null | undefined): string | null => {
      if (code === null || code === undefined) return null;
      const word = codeWord(code);
      return word ? `${code}, ${word}` : String(code);
    },
    [codeWord],
  );

  const sentence = useCallback(
    (item: Pick<AdminAuditLogItem, "summary" | "action" | "entity_type" | "login_identifier" | "category">): string => {
      const s = auditSentence(item);
      switch (s.kind) {
        case "loginFailed": {
          const identifier = maskAuditIdentifier(s.identifier);
          return identifier ? t("sentence.loginFailed", { identifier }) : t("sentence.loginFailedNoId");
        }
        case "login":
          return t("sentence.login");
        case "logout":
          return t("sentence.logout");
        case "route":
          return tRoutes(`routes.${s.routeKey}`);
        case "generic": {
          const topic = s.topic && (AUDIT_CATEGORIES as readonly string[]).includes(s.topic) ? s.topic : null;
          return topic
            ? t(`generic.${s.verb}`, { topic: t(`categories.${topic as (typeof AUDIT_CATEGORIES)[number]}`) })
            : t(`genericNoTopic.${s.verb}`);
        }
        case "text":
          return s.text;
        case "legacy":
          return t(`legacy.${s.key}`, s.values);
        case "position":
          return t(`position.${s.change}`, { role: translateRole(s.role), person: s.person });
        case "action":
          return s.action;
      }
    },
    [t, tRoutes, translateRole],
  );

  /** «POST /evidence-review/honor/37/approve» under a generic sentence; null when the sentence is not generic. */
  const rawRoute = useCallback(
    (item: Pick<AdminAuditLogItem, "summary" | "action" | "entity_type" | "login_identifier" | "category">) =>
      auditGenericRawRoute(item),
    [],
  );

  /** «31 dic 2026», plus «, 14:05» when the value carries a time of day. */
  const dateValue = useCallback(
    (iso: string, dateOnly: boolean): string => {
      const day = new Intl.DateTimeFormat(bcp47, {
        timeZone: dateOnly ? "UTC" : AUDIT_TIME_ZONE,
        day: "numeric",
        month: "short",
        year: "numeric",
      })
        .format(new Date(dateOnly && iso.length === 10 ? `${iso}T12:00:00Z` : iso))
        .replace(/\.(?=\s|$)/g, "");
      return dateOnly ? day : `${day}, ${time(iso)}`;
    },
    [bcp47, time],
  );

  /** Name of a changed data point: «Estado», «Vence»; unknown keys are prettified. */
  const changeField = useCallback(
    (entry: Pick<AuditChangeEntry, "kind" | "field" | "count">): string => {
      if (entry.kind === "addedList") return t("sheet.diff.addedList", { count: entry.count ?? 0 });
      if (entry.kind === "removedList") return t("sheet.diff.removedList", { count: entry.count ?? 0 });
      const known = auditKnownField(entry.field);
      return known ? t(`sheet.field.${known}`) : prettifyChangeField(entry.field);
    },
    [t],
  );

  /** A value in words: dates formatted, states translated, nothing raw. Null when empty. */
  const changeValue = useCallback(
    (value: AuditChangeValue | undefined): string | null => {
      if (!value || value.kind === "empty") return null;
      switch (value.kind) {
        case "bool":
          return value.value ? t("sheet.diff.yes") : t("sheet.diff.no");
        case "date":
          return dateValue(value.iso, value.dateOnly);
        case "state":
          return t(`sheet.state.${value.code}`);
        case "items":
          return t("sheet.diff.items", { count: value.count });
        case "text":
          return value.text;
      }
    },
    [dateValue, t],
  );

  /** Second line under «Qué pasó»: «Falló · 400, datos no válidos» / «2 cambios» / club. */
  const subline = useCallback(
    (item: AdminAuditLogItem): string => {
      const bits: string[] = [];
      if (item.result === "failed") {
        const detail = failDetail(item.status_code);
        bits.push(detail ? t("subline.failed", { detail }) : t("subline.failedPlain"));
      } else if (item.changes_count && item.changes_count > 0) {
        bits.push(t("subline.changes", { count: item.changes_count }));
      } else if (auditIsReactivable(item)) {
        bits.push(t("subline.reactivable"));
      }
      if (item.club?.name) bits.push(item.club.name);
      return bits.join(" · ");
    },
    [failDetail, t],
  );

  const actorName = useCallback(
    (item: Pick<AdminAuditLogItem, "actor" | "actor_kind">): string => {
      const display = auditActorDisplay(item);
      if (display.kind === "system") return t("actor.system");
      if (display.kind === "nobody") return t("actor.nobody");
      return display.name ?? t("actor.nobody");
    },
    [t],
  );

  const actorSubline = useCallback(
    (item: Parameters<typeof auditActorSubline>[0]): string => {
      const s = auditActorSubline(item);
      switch (s.kind) {
        case "guardianActing":
          return s.onBehalfOf ? t("actor.guardianActing", { name: s.onBehalfOf }) : t("actor.guardianActingNoName");
        case "supervised":
          return t("actor.supervised");
        case "system":
          return t("actor.systemJob");
        case "linkedDevice":
          return t("actor.linkedDevice");
        case "attempt":
          return t("actor.attempt");
        case "nobody":
          return t("actor.noSession");
        case "role":
          return s.role;
        case "none":
          return "";
      }
    },
    [t],
  );

  /** Short «Desde» label for the table. */
  const clientShort = useCallback(
    (client: AdminAuditLogItem["client"]): string => {
      switch (client) {
        case "panel":
          return t("clients.panel");
        case "app":
          return t("clients.app");
        case "system":
          return t("clients.system");
        case null:
          return t("clients.unknown");
        default:
          return t("clients.other");
      }
    },
    [t],
  );

  /** Long «Desde» label for the sheet: «Panel web · Chrome en macOS». */
  const clientFull = useCallback(
    (client: AdminAuditLogItem["client"], userAgent: string | null): string => {
      const label = auditClientLabel(client, userAgent);
      switch (label.kind) {
        case "panelFull":
          return t("clientLabel.panelFull", { browser: label.browser, os: label.os });
        case "panelBrowser":
          return t("clientLabel.panelBrowser", { browser: label.browser });
        case "panel":
          return t("clientLabel.panel");
        case "appDevice":
          return t("clientLabel.appDevice", { device: label.device });
        case "app":
          return t("clientLabel.app");
        case "system":
          return t("clientLabel.system");
        case "unknown":
          return t("clientLabel.unknown");
        case "other":
          return t("clientLabel.other");
      }
    },
    [t],
  );

  return {
    time,
    timeWithSeconds,
    shortDate,
    dayMonth,
    longDate,
    dayLabel,
    whenPhrase,
    codeWord,
    failDetail,
    sentence,
    rawRoute,
    changeField,
    changeValue,
    subline,
    actorName,
    actorSubline,
    clientShort,
    clientFull,
  };
}

export type AuditText = ReturnType<typeof useAuditText>;
