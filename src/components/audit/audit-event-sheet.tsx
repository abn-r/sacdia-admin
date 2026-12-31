"use client";

import { useMemo } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  Globe,
  Layers,
  Lock,
  ScrollText,
  User,
  UserRound,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { QueueSheetNav } from "@/components/review-queues/queue-sheet-nav";
import type { QueueNavigation } from "@/components/review-queues/use-queue-navigation";
import type { AdminAuditLogDetail, AdminAuditLogItem } from "@/lib/api/audit-logs";
import {
  auditPersonName,
  auditRecordLabel,
  auditIsReactivable,
  auditRequestFacts,
  isAuditDenied,
} from "@/lib/audit/audit-event";
import type { AuditPivot } from "@/lib/audit/audit-filters";
import { auditDayKey } from "@/lib/audit/audit-filters";
import { describeAuditChanges } from "@/lib/audit/describe-audit-changes";
import { usePermissionLabels } from "@/components/rbac/use-permission-labels";
import { splitPermissionKey } from "@/lib/rbac/permission-areas";
import { hasAuditEntityId } from "@/lib/audit/describe-audit-route";
import { cn } from "@/lib/utils";
import { AUDIT_TIME_ZONE, type AuditText } from "./use-audit-text";

type PivotRow = { pivot: AuditPivot; icon: LucideIcon; label: string; count: number };

export interface AuditEventSheetProps {
  open: boolean;
  /** The row (from the list, or the detail when it was opened by link). */
  item: AdminAuditLogItem | null;
  detail: AdminAuditLogDetail | null;
  detailError: boolean;
  navigation: QueueNavigation | null;
  today: string;
  text: AuditText;
  onClose: () => void;
  onRetry: () => void;
  onPivot: (pivot: AuditPivot, what: string) => void;
  onCopyLink: (id: string) => void;
  /** Where focus goes when the sheet closes (the row that opened it). */
  onCloseAutoFocus?: (event: Event) => void;
}

function ResultLine({ item, text, today }: { item: AdminAuditLogItem; text: AuditText; today: string }) {
  const t = useTranslations("audit.screen");
  if (item.result === "failed") {
    const isLogin = item.action.toUpperCase() === "LOGIN_FAILED" || (item.kind === "sessions" && item.status_code === 401);
    const detail = text.failDetail(item.status_code);
    const head = isLogin
      ? t("sheet.loginFailed")
      : isAuditDenied(item)
        ? t("sheet.denied")
        : detail
          ? t("sheet.failed", { detail })
          : t("sheet.failedPlain");
    return (
      <div role="status" className="flex items-start gap-2.5 rounded-lg bg-muted px-3 py-2.5">
        <XCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
        <p className="leading-5">
          <b className="font-semibold">{head}</b>
          <span className="mt-0.5 block text-muted-foreground text-xs leading-4">{t("sheet.noChange")}</span>
        </p>
      </div>
    );
  }
  const note =
    item.kind === "sessions"
      ? t("sheet.savedSession")
      : item.source === "service"
        ? t("sheet.savedServer")
        : t("sheet.savedRequest");
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-lg bg-muted px-3 py-2.5">
      <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <p className="leading-5">
        <b className="font-semibold">{t("sheet.saved", { when: text.whenPhrase(item.created_at, today) })}</b>
        <span className="mt-0.5 block text-muted-foreground text-xs leading-4">{note}</span>
      </p>
    </div>
  );
}

function ChangesTable({ detail, text }: { detail: AdminAuditLogDetail; text: AuditText }) {
  const t = useTranslations("audit.screen");
  const { permission } = usePermissionLabels();
  const rows = useMemo(
    () =>
      describeAuditChanges(detail.changes).map((entry) => {
        const list = entry.kind === "addedList" || entry.kind === "removedList";
        // Permission keys (`users:read`) read as «Usuarios · Ver».
        const readable = (name: string) =>
          /^[a-z_-]+:[a-z_:-]+$/.test(name) ? permission(splitPermissionKey(name)) : name;
        const names = entry.names && entry.names.length > 0 ? entry.names.map(readable).join(", ") : null;
        return {
          field: text.changeField(entry),
          before:
            entry.kind === "changed"
              ? text.changeValue(entry.from)
              : entry.kind === "removed"
                ? text.changeValue(entry.value)
                : entry.kind === "removedList"
                  ? names
                  : null,
          after:
            entry.kind === "changed"
              ? text.changeValue(entry.to)
              : entry.kind === "removed" || entry.kind === "removedList"
                ? null
                : list
                  ? names
                  : text.changeValue(entry.value),
        };
      }),
    [detail.changes, text, permission],
  );

  if (rows.length === 0) return null;
  return (
    <div className="overflow-hidden rounded-lg border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground text-xs">
            <th scope="col" className="h-8 px-3 font-normal">
              {t("sheet.diff.data")}
            </th>
            <th scope="col" className="h-8 px-3 font-normal">
              {t("sheet.diff.before")}
            </th>
            <th scope="col" className="h-8 px-3 font-normal">
              {t("sheet.diff.after")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row, index) => (
            <tr key={`${row.field}-${index}`} className="align-top">
              <td className="w-[34%] px-3 py-2 text-muted-foreground">{row.field}</td>
              <td className={cn("px-3 py-2 break-words text-muted-foreground", row.before && "line-through decoration-muted-foreground/50")}>
                {row.before ?? <span aria-label={t("sheet.diff.empty")}>—</span>}
              </td>
              <td className="px-3 py-2 font-medium break-words">
                {row.after ?? <span aria-label={t("sheet.diff.empty")}>—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function QuietNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-muted-foreground text-xs leading-4">
      <ScrollText aria-hidden className="mt-px size-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-3.5 py-2">
      <dt className="w-24 shrink-0 text-muted-foreground sm:w-28">{label}</dt>
      <dd className="min-w-0 flex-1 text-right break-words [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Sub({ children }: { children: React.ReactNode }) {
  return <small className="block text-muted-foreground text-xs leading-4">{children}</small>;
}

export function AuditEventSheet({
  open,
  item,
  detail,
  detailError,
  navigation,
  today,
  text,
  onClose,
  onRetry,
  onPivot,
  onCopyLink,
  onCloseAutoFocus,
}: AuditEventSheetProps) {
  const t = useTranslations("audit.screen");
  const facts = auditRequestFacts(detail);

  const pivots = useMemo<PivotRow[]>(() => {
    if (!item || !detail?.pivots) return [];
    const p = detail.pivots;
    const rows: PivotRow[] = [];
    if (item.actor && p.actor !== null && p.actor !== undefined) {
      rows.push({
        pivot: { kind: "who", value: item.actor.user_id },
        icon: User,
        label: t("sheet.pivot.actor", { name: auditPersonName(item.actor) ?? text.actorName(item) }),
        count: p.actor,
      });
    }
    if (item.target && p.target !== null && p.target !== undefined && item.target.user_id !== item.actor?.user_id) {
      rows.push({
        pivot: { kind: "about", value: item.target.user_id },
        icon: UserRound,
        label: t("sheet.pivot.target", { name: auditPersonName(item.target) ?? "" }),
        count: p.target,
      });
    }
    if (hasAuditEntityId(item.entity_id) && p.entity !== null && p.entity !== undefined) {
      rows.push({
        pivot: { kind: "entity", value: `${item.entity_type}:${item.entity_id}` },
        icon: Layers,
        label: t("sheet.pivot.entity"),
        count: p.entity,
      });
    }
    if (facts.ip && p.ip !== null && p.ip !== undefined) {
      rows.push({
        pivot: { kind: "ip", value: facts.ip },
        icon: Globe,
        label: t("sheet.pivot.ip", { ip: facts.ip }),
        count: p.ip,
      });
    }
    if (item.correlation_id && p.correlation !== null && p.correlation !== undefined && p.correlation > 1) {
      rows.push({
        pivot: { kind: "corr", value: item.correlation_id },
        icon: ArrowRightLeft,
        label: t("sheet.pivot.correlation"),
        count: p.correlation,
      });
    }
    return rows;
  }, [detail?.pivots, facts.ip, item, t, text]);

  function pivotWhat(row: PivotRow): string {
    switch (row.pivot.kind) {
      case "who":
        return auditPersonName(item?.actor) ?? "";
      case "about":
        return auditPersonName(item?.target) ?? "";
      case "ip":
        return row.pivot.value;
      case "entity":
        return t("sheet.pivot.whatEntity");
      case "corr":
        return t("sheet.pivot.whatCorrelation");
    }
  }

  const when = item ? auditDayKey(item.created_at, AUDIT_TIME_ZONE) : "";
  const onBehalf = auditPersonName(item?.on_behalf_of);
  const about = auditPersonName(item?.target);
  const showAbout = Boolean(item?.target && item.target.user_id !== item.on_behalf_of?.user_id && item.target.user_id !== item.actor?.user_id);
  const actorSub = item ? text.actorSubline(item) : "";
  const rawRoute = item ? text.rawRoute(item) : null;
  const requestCode = facts.statusCode;
  const codeWord = text.codeWord(requestCode);

  return (
    <Sheet open={open} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="flex flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[560px]"
        {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}
      >
        {navigation ? <QueueSheetNav navigation={navigation} /> : null}
        <SheetHeader className={cn("gap-1.5 border-b px-5 pt-4 pb-4", navigation ? "pr-40" : "pr-14")}>
          <p className="flex items-center gap-1.5 text-muted-foreground text-xs">
            <ScrollText aria-hidden className="size-3.5 shrink-0" />
            <span className="tabular-nums">{item ? t("sheet.event", { id: item.audit_log_id }) : ""}</span>
          </p>
          <SheetTitle className="font-semibold text-lg tracking-tight">
            {item ? text.sentence(item) : t("sheet.loadingDetail")}
          </SheetTitle>
          {rawRoute ? <p className="break-all font-mono text-muted-foreground text-xs leading-4">{rawRoute}</p> : null}
          <SheetDescription>
            {item ? `${text.actorName(item)} · ${text.dayMonth(when)}, ${text.time(item.created_at)}` : null}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-sm">
          {item ? <ResultLine item={item} text={text} today={today} /> : null}

          {item ? (
            <section className="space-y-2">
              <h3 className="font-semibold text-xs text-muted-foreground">{t("sheet.changes")}</h3>
              {detail ? (
                <>
                  <ChangesTable detail={detail} text={text} />
                  {describeAuditChanges(detail.changes).length === 0 ? (
                    <QuietNote>
                      {item.result === "failed"
                        ? t("sheet.diff.noneFailed")
                        : item.kind === "sessions"
                          ? t("sheet.diff.noneSession")
                          : auditIsReactivable(item)
                            ? t("sheet.diff.noneRequestSoft")
                            : t("sheet.diff.noneRequest")}
                    </QuietNote>
                  ) : null}
                </>
              ) : detailError ? null : (
                <Skeleton aria-label={t("sheet.loadingDetail")} className="h-20 w-full rounded-lg" />
              )}
            </section>
          ) : null}

          {detailError ? (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
              <span className="text-muted-foreground">{t("sheet.detailError")}</span>
              <Button type="button" size="sm" variant="outline" onClick={onRetry}>
                {t("sheet.retry")}
              </Button>
            </div>
          ) : null}

          {item ? (
            <section className="space-y-2">
              <h3 className="font-semibold text-xs text-muted-foreground">{t("sheet.facts")}</h3>
              <dl className="divide-y rounded-lg border">
                <Fact label={t("sheet.fact.who")}>
                  {text.actorName(item)}
                  {actorSub ? <Sub>{actorSub}</Sub> : null}
                </Fact>
                {onBehalf ? <Fact label={t("sheet.fact.onBehalf")}>{onBehalf}</Fact> : null}
                {showAbout && about ? <Fact label={t("sheet.fact.about")}>{about}</Fact> : null}
                {item.club ? <Fact label={t("sheet.fact.club")}>{item.club.name}</Fact> : null}
                <Fact label={t("sheet.fact.when")}>
                  {text.longDate(item.created_at)}
                  <Sub>{t("sheet.fact.whenZone", { time: text.timeWithSeconds(item.created_at) })}</Sub>
                </Fact>
                {detail || item.client !== undefined ? (
                  <Fact label={t("sheet.fact.from")}>{text.clientFull(item.client, facts.userAgent)}</Fact>
                ) : null}
                {facts.ip ? (
                  <Fact label={t("sheet.fact.ip")}>
                    <code className="font-mono text-muted-foreground text-xs">{facts.ip}</code>
                  </Fact>
                ) : null}
                {facts.method && facts.path ? (
                  <Fact label={t("sheet.fact.request")}>
                    <code className="font-mono text-muted-foreground text-xs leading-4 break-all">
                      {facts.method} {facts.path}
                    </code>
                    {requestCode !== null ? (
                      <Sub>
                        {facts.durationMs !== null
                          ? t("sheet.fact.requestMetaCode", {
                              code: codeWord ? `${requestCode} ${codeWord}` : String(requestCode),
                              ms: Math.round(facts.durationMs).toLocaleString(),
                            })
                          : codeWord
                            ? `${requestCode} ${codeWord}`
                            : String(requestCode)}
                      </Sub>
                    ) : null}
                  </Fact>
                ) : null}
                <Fact label={t("sheet.fact.record")}>
                  <code className="font-mono text-muted-foreground text-xs">{auditRecordLabel(item)}</code>
                  <Sub>{t("sheet.fact.recordAction", { action: item.action })}</Sub>
                </Fact>
              </dl>
            </section>
          ) : null}

          {pivots.length > 0 ? (
            <section className="space-y-2">
              <h3 className="font-semibold text-xs text-muted-foreground">{t("sheet.trail")}</h3>
              <ul className="divide-y rounded-lg border">
                {pivots.map((row) => (
                  <li key={row.pivot.kind}>
                    <button
                      type="button"
                      onClick={() => onPivot(row.pivot, pivotWhat(row))}
                      className="flex min-h-10 w-full items-center gap-2.5 px-3.5 py-2 text-left outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                    >
                      <row.icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1">{row.label}</span>
                      <small className="text-muted-foreground text-xs tabular-nums">
                        {t("sheet.pivot.count", { count: row.count })}
                      </small>
                      <ArrowRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <SheetFooter className="mt-0 flex-row flex-wrap items-center gap-2 border-t px-5 py-3">
          <p className="flex min-w-0 flex-1 items-center gap-2 text-muted-foreground text-xs leading-4">
            <Lock aria-hidden className="size-3.5 shrink-0" />
            <span>{t("sheet.lock")}</span>
          </p>
          {item ? (
            <Button type="button" variant="outline" size="sm" onClick={() => onCopyLink(item.audit_log_id)}>
              <Copy aria-hidden />
              {t("sheet.copyLink")}
            </Button>
          ) : null}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
