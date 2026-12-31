"use client";

import { Fragment } from "react";
import {
  Award,
  Banknote,
  Building2,
  CalendarDays,
  Globe,
  Key,
  LockOpen,
  Monitor,
  Settings2,
  Smartphone,
  Tag,
  User,
  UserX,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdminAuditLogItem, AuditCategory, AuditClient } from "@/lib/api/audit-logs";
import { AUDIT_CATEGORIES } from "@/lib/audit/audit-filters";
import { auditActorDisplay, auditInitials, type AuditDayGroup } from "@/lib/audit/audit-event";
import { cn } from "@/lib/utils";
import type { AuditText } from "./use-audit-text";

export const AUDIT_CATEGORY_ICON: Record<string, LucideIcon> = {
  access: LockOpen,
  permissions: Key,
  people: Users,
  family: User,
  clubs: Building2,
  activities: CalendarDays,
  certificates: Award,
  finance: Banknote,
  system: Settings2,
  other: Tag,
};

const CLIENT_ICON: Record<NonNullable<AuditClient>, LucideIcon> = {
  panel: Monitor,
  app: Smartphone,
  system: Settings2,
  other: Globe,
};

export function AuditActorAvatar({ item, className }: { item: Pick<AdminAuditLogItem, "actor" | "actor_kind">; className?: string }) {
  const display = auditActorDisplay(item);
  const base = "inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground";
  if (display.kind === "system") {
    return (
      <span aria-hidden className={cn(base, className)}>
        <Settings2 className="size-3.5" />
      </span>
    );
  }
  if (display.kind === "nobody") {
    return (
      <span aria-hidden className={cn(base, className)}>
        <UserX className="size-3.5" />
      </span>
    );
  }
  return (
    <span aria-hidden className={cn(base, "font-medium text-2xs", className)}>
      {auditInitials(display.name)}
    </span>
  );
}

function ActorCell({ item, text }: { item: AdminAuditLogItem; text: AuditText }) {
  const sub = text.actorSubline(item);
  return (
    <span className="flex min-w-0 items-center gap-2">
      <AuditActorAvatar item={item} />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate">{text.actorName(item)}</span>
        {sub ? <span className="max-w-[26ch] truncate text-muted-foreground text-xs">{sub}</span> : null}
      </span>
    </span>
  );
}

function WhatCell({ item, text }: { item: AdminAuditLogItem; text: AuditText }) {
  const sub = text.subline(item);
  const raw = text.rawRoute(item);
  const failed = item.result === "failed";
  return (
    <span className="flex min-w-0 flex-col leading-snug">
      <span className="font-medium">{text.sentence(item)}</span>
      {raw ? <span className="break-all font-mono text-muted-foreground text-[11px] leading-4">{raw}</span> : null}
      {sub ? <span className={cn("text-xs", failed ? "font-medium text-destructive" : "text-muted-foreground")}>{sub}</span> : null}
    </span>
  );
}

export interface AuditEventTableProps {
  groups: AuditDayGroup[];
  today: string;
  selectedId: string | null;
  onOpen: (item: AdminAuditLogItem) => void;
  text: AuditText;
  /** Label of the active tab, for the accessible name of the table. */
  label: string;
}

export function AuditEventTable({ groups, today, selectedId, onOpen, text, label }: AuditEventTableProps) {
  const t = useTranslations("audit.screen");
  const tableLabel = t("list.label", { tab: label });

  return (
    <>
      <div className="hidden sm:block">
        <Table aria-label={tableLabel}>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-10 w-px text-muted-foreground text-xs font-normal">{t("columns.time")}</TableHead>
              <TableHead className="h-10 text-muted-foreground text-xs font-normal">{t("columns.what")}</TableHead>
              <TableHead className="h-10 text-muted-foreground text-xs font-normal">{t("columns.who")}</TableHead>
              <TableHead className="hidden h-10 text-muted-foreground text-xs font-normal min-[1180px]:table-cell">
                {t("columns.topic")}
              </TableHead>
              <TableHead className="h-10 text-muted-foreground text-xs font-normal">{t("columns.from")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((group) => (
              <Fragment key={group.day}>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <th scope="rowgroup" colSpan={5} className="h-8 px-3 text-left font-normal text-muted-foreground text-xs">
                    <b className="font-semibold text-foreground">{text.dayLabel(group.day, today)}</b>
                    {" · "}
                    {t("day.events", { count: group.items.length })}
                    {group.failed > 0 ? ` · ${t("day.failed", { count: group.failed })}` : ""}
                  </th>
                </TableRow>
                {group.items.map((item) => {
                  const CategoryIcon = AUDIT_CATEGORY_ICON[item.category ?? "other"] ?? Tag;
                  const ClientIcon = item.client === null ? null : CLIENT_ICON[item.client ?? "other"];
                  const failed = item.result === "failed";
                  return (
                    <TableRow
                      key={item.audit_log_id}
                      className="cursor-pointer outline-none focus-visible:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                      tabIndex={0}
                      data-audit-row={item.audit_log_id}
                      data-state={selectedId === item.audit_log_id ? "selected" : undefined}
                      aria-label={t(failed ? "list.rowLabelFailed" : "list.rowLabel", {
                        time: text.time(item.created_at),
                        actor: text.actorName(item),
                        what: text.sentence(item),
                      })}
                      onClick={() => onOpen(item)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onOpen(item);
                        }
                      }}
                    >
                      <TableCell className="w-px pr-1 text-muted-foreground">{text.time(item.created_at)}</TableCell>
                      <TableCell className="max-w-[460px] min-w-[280px] whitespace-normal py-2">
                        <WhatCell item={item} text={text} />
                      </TableCell>
                      <TableCell className="max-w-[260px] py-2">
                        <ActorCell item={item} text={text} />
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground min-[1180px]:table-cell">
                        <span className="inline-flex items-center gap-1.5">
                          <CategoryIcon aria-hidden className="size-3.5 shrink-0" />
                          {t(`categories.${asAuditCategory(item.category)}`)}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          {ClientIcon ? <ClientIcon aria-hidden className="size-3.5 shrink-0" /> : null}
                          {text.clientShort(item.client)}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="sm:hidden" aria-label={tableLabel}>
        {groups.map((group) => (
          <Fragment key={group.day}>
            <li className="px-3 pt-3 pb-1 text-muted-foreground text-xs">
              <b className="font-semibold text-foreground">{text.dayLabel(group.day, today)}</b>
              {" · "}
              {t("day.events", { count: group.items.length })}
              {group.failed > 0 ? ` · ${t("day.failed", { count: group.failed })}` : ""}
            </li>
            {group.items.map((item) => {
              const failed = item.result === "failed";
              return (
                <li key={item.audit_log_id} className="border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onOpen(item)}
                    data-audit-row={item.audit_log_id}
                    data-state={selectedId === item.audit_log_id ? "selected" : undefined}
                    className="grid min-h-12 w-full grid-cols-[1fr_auto] gap-x-3 px-3 py-2 text-left outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset data-[state=selected]:bg-muted"
                  >
                    <span className="truncate font-medium">{text.sentence(item)}</span>
                    <span className="text-muted-foreground tabular-nums">{text.time(item.created_at)}</span>
                    <span className="truncate text-muted-foreground text-xs">
                      {[text.actorName(item), item.club?.name].filter(Boolean).join(" · ")}
                    </span>
                    <span className={cn("text-right text-xs", failed ? "font-medium text-destructive" : "text-muted-foreground")}>
                      {failed ? t("list.failed") : text.clientShort(item.client)}
                    </span>
                  </button>
                </li>
              );
            })}
          </Fragment>
        ))}
      </ul>
    </>
  );
}

export function asAuditCategory(value: string | undefined): AuditCategory {
  return (AUDIT_CATEGORIES as readonly string[]).includes(value ?? "") ? (value as AuditCategory) : "other";
}

export function AuditEventSkeleton({ rows = 8 }: { rows?: number }) {
  const t = useTranslations("audit.screen");
  return (
    <div aria-busy="true" aria-label={t("list.loading")} className="divide-y">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-3 py-3">
          <Skeleton className="h-4 w-10" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="hidden h-7 w-40 sm:block" />
        </div>
      ))}
    </div>
  );
}
