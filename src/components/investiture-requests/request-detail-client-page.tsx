"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, ShieldAlert } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  canDecidePerson,
  listInvestitureRequestsFromClient,
  resolveInvestitureRequest,
  type InvestitureRequest,
  type InvestitureRequestPerson,
  type InvestitureResolution,
} from "@/lib/api/investiture-requests";
import {
  agendaDay,
  civilDay,
  clubSectionLabel,
  daysBetween,
  defaultOrder,
  isOpenRequest,
  nextToDecide,
  todayFromNow,
  windowStatus,
  type OrderEntry,
  type ViewerKind,
  type WindowStatus,
} from "./agenda-model";
import {
  buildPayload,
  checkConfirm,
  markAllInvest,
  patchMark,
  tally,
  toggleMark,
  type DecisionAction,
  type Marks,
} from "./decision-model";
import { DetailCard } from "./detail-card";
import { deciderOf, pendingSubline, resolvedShared, type Decider } from "./detail-model";
import {
  getInvestitureRequestErrorCode,
  getInvestitureRequestErrorMessage,
} from "./investiture-request-errors";
import { buildNotices } from "./notice-texts";
import { NoticePreview } from "./notice-preview";
import { PendingRow, ResolvedRow } from "./person-rows";
import { readOrder } from "./request-order";
import { RequestHeader } from "./request-header";
import { ResolutionSummary, hasUnapplied } from "./resolution-summary";
import { useDayLabels } from "./use-day-labels";
import { WhoDecides } from "./who-decides";
import { WindowCard } from "./window-meter";

const LIST_PATH = "/dashboard/investiture-requests";
const SETTINGS_PATH = "/dashboard/configuration/investiture";

const CLOSED_CODES = new Set([
  "INVESTITURE_REQUEST_WINDOW_CLOSED",
  "INVESTITURE_REQUEST_YEAR_CLOSED",
]);

export interface RequestDetailClientPageProps {
  request: InvestitureRequest;
  /** Server clock (ISO): the server render and the hydration agree on «hoy». */
  nowIso: string;
  viewer: ViewerKind;
  /** Id of the person looking, to tell «lo decidiste tú» from someone else. */
  viewerId?: string | null;
  /** Display name of the viewer: the «Autorizó» of the notices they will send. */
  viewerName?: string | null;
  /** The viewer can read the window and pastors screen. */
  canReadWindow?: boolean;
}

type After = { said: string; left: number; next: OrderEntry | null };

export function RequestDetailClientPage({
  request,
  nowIso,
  viewer,
  viewerId = null,
  viewerName = null,
  canReadWindow = false,
}: RequestDetailClientPageProps) {
  const t = useTranslations("queues.investitures.detail");
  const tRoot = useTranslations("investiture_requests");
  const locale = useLocale();
  const router = useRouter();

  const today = useMemo(() => todayFromNow(nowIso), [nowIso]);
  const currentYear = Number(today.slice(0, 4)) || null;
  const labels = useDayLabels(currentYear);
  const window_ = useMemo(() => windowStatus(request.window, today), [request.window, today]);

  const [marks, setMarks] = useState<Marks>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [closedCode, setClosedCode] = useState<string | null>(null);
  const [resolution, setResolution] = useState<InvestitureResolution | null>(null);
  const [after, setAfter] = useState<After | null>(null);
  // People resolved in this session, so the page shows the result at once.
  const [applied, setApplied] = useState<Record<string, InvestitureRequestPerson>>({});
  // The authorizer never receives the stored reason: keep what was typed here.
  const [typed, setTyped] = useState<Record<string, { reason?: string; comment?: string }>>({});
  const [order, setOrder] = useState<OrderEntry[] | null>(null);

  const people = useMemo(
    () => request.people.map((person) => applied[person.person_id] ?? person),
    [request.people, applied],
  );
  const pendingPeople = people.filter((person) => person.status === "PENDING");
  const resolvedPeople = people.filter((person) => person.status !== "PENDING");

  const windowBlocked =
    closedCode === "INVESTITURE_REQUEST_WINDOW_CLOSED" ||
    window_?.kind === "closed" ||
    window_?.kind === "not_started";
  const yearClosed = closedCode === "INVESTITURE_REQUEST_YEAR_CLOSED";
  const blocked = windowBlocked || yearClosed;

  const decidable = blocked ? [] : pendingPeople.filter(canDecidePerson);
  const current = tally(decidable, marks);
  const check = checkConfirm(current, { blocked: decidable.length === 0 });
  const undecided = decidable.filter((person) => !marks[person.person_id]);

  // The order the list showed, or the one a fresh visit to the list would show.
  useEffect(() => {
    const yearId = request.ecclesiastical_year_id;
    const stored = readOrder(yearId);
    if (stored) {
      setOrder(stored);
      return;
    }
    let cancelled = false;
    listInvestitureRequestsFromClient(yearId, { includeResolved: true })
      .then((all) => {
        if (cancelled) return;
        const tab = isOpenRequest(request) ? "pending" : "resolved";
        const sharedWindow = windowStatus(request.window, today);
        setOrder(defaultOrder(all, tab, { today, window: sharedWindow }));
      })
      .catch(() => {
        if (!cancelled) setOrder([]);
      });
    return () => {
      cancelled = true;
    };
    // The order is read once per request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.request_id]);

  const position = order ? order.findIndex((entry) => entry.id === request.request_id) : -1;
  const previous = position > 0 && order ? order[position - 1] : null;
  const next = position >= 0 && order && position < order.length - 1 ? order[position + 1] : null;

  const go = useCallback(
    (entry: OrderEntry | null) => {
      if (entry) router.push(`${LIST_PATH}/${encodeURIComponent(entry.id)}`);
    },
    [router],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], [role='dialog']")) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "j") go(next);
      else if (event.key === "k") go(previous);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [go, next, previous]);

  function setAction(personId: string, action: DecisionAction) {
    setMarks((prev) => toggleMark(prev, personId, action));
  }

  function investAll() {
    setMarks((prev) => markAllInvest(prev, undecided));
    toast(t("pending.investAllToast", { count: undecided.length }));
  }

  async function submit() {
    const payload = buildPayload(current, marks);
    const typedNow: Record<string, { reason?: string; comment?: string }> = {};
    for (const item of payload.reject) typedNow[item.person_id] = { reason: item.reason };
    for (const item of payload.invest) {
      if (item.comment) typedNow[item.person_id] = { comment: item.comment };
    }

    setClosedCode(null);
    let result: InvestitureResolution;
    try {
      result = await resolveInvestitureRequest(request.request_id, payload);
    } catch (error) {
      const code = getInvestitureRequestErrorCode(error);
      if (code && CLOSED_CODES.has(code)) setClosedCode(code);
      // The dialog stays open and shows this message inline.
      throw new Error(getInvestitureRequestErrorMessage(error, tRoot, { context: "resolve" }));
    }

    const resolvedNow = [
      ...result.invested,
      ...result.rejected_by_person,
      ...result.rejected_by_system,
      ...result.retired,
    ];
    setApplied((prev) => ({
      ...prev,
      ...Object.fromEntries(resolvedNow.map((person) => [person.person_id, person])),
    }));
    setTyped((prev) => ({ ...prev, ...typedNow }));
    setMarks((prev) => {
      const nextMarks = { ...prev };
      for (const person of resolvedNow) delete nextMarks[person.person_id];
      return nextMarks;
    });
    setResolution(result);

    const left = pendingPeople.length - resolvedNow.length;
    const said = [
      result.invested.length > 0 ? t("after.invested", { count: result.invested.length }) : null,
      result.rejected_by_person.length > 0
        ? t("after.rejected", { count: result.rejected_by_person.length })
        : null,
      // A mark the backend could not apply because the person no longer meets the requirements.
      result.rejected_by_system.length > 0
        ? t("after.system", { count: result.rejected_by_system.length })
        : null,
    ]
      .filter((part): part is string => part !== null)
      .join(", ");
    const entries = order ?? [];
    setAfter({ said, left, next: nextToDecide(entries, request.request_id) });
    toast.success(t("after.toast", { said, left: Math.max(0, left) }));
    router.refresh();
  }

  const noValue = t("noValue");
  const title = clubSectionLabel(request) || t("titleFallback");
  const district = request.district_name ?? noValue;
  const nearest = agendaDay({ ...request, people: pendingPeople.length > 0 ? people : request.people });

  // The window as the page knows it now: one that closed while deciding counts as closed.
  const windowView: WindowStatus | null =
    closedCode === "INVESTITURE_REQUEST_WINDOW_CLOSED" && window_ && window_.kind !== "closed"
      ? { kind: "closed", start: window_.start, end: window_.end }
      : window_;

  const blockedMessage = blocked ? blockedText() : null;

  function blockedText(): ReactNode {
    if (yearClosed) return t("blocked.yearClosed");
    if (closedCode === "INVESTITURE_REQUEST_WINDOW_CLOSED" && window_?.kind !== "closed") {
      return t("blocked.closedNow");
    }
    const date = window_?.end ? labels.long(window_.end) : "";
    if (window_?.kind === "not_started") {
      return t("blocked.notStarted", { date: window_.start ? labels.long(window_.start) : "" });
    }
    if (viewer === "pastor") return t("blocked.closedAskField", { date });
    if (canReadWindow) {
      return t.rich("blocked.closedCanConfigure", {
        date,
        link: (chunks) => (
          <Link href={SETTINGS_PATH} className="font-medium text-primary underline-offset-4 hover:underline">
            {chunks}
          </Link>
        ),
      });
    }
    return t("blocked.closed", { date });
  }

  // Who decided a person, in the singular for a row and in the plural for a card's header.
  const deciderText = (decider: Decider, many: boolean): string => {
    const [dated, undated] = DECIDER_KEYS[many ? "many" : "one"][decider.kind];
    return t(decider.day ? dated : undated, {
      date: decider.day ? labels.short(decider.day) : "",
      name: decider.name ?? "",
    });
  };

  const personMeta = (person: InvestitureRequestPerson, withDate: boolean): string => {
    const className = person.class_name ?? t("person.noClass");
    if (!withDate) return className;
    const day = civilDay(person.investiture_date);
    const date = day ? labels.short(day) : noValue;
    const past = day !== null && daysBetween(today, day) < 0 && person.status === "PENDING";
    return t(past ? "person.metaLate" : "person.meta", { class: className, date });
  };

  const nameList = (list: InvestitureRequestPerson[]) =>
    new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(
      list.map((person) => person.user_name ?? t("person.noName")),
    );

  const confirmDescription = (
    <div className="space-y-2">
      {current.invest.length > 0 && (
        <p>
          <span className="font-medium text-foreground">
            {t("confirm.invest", { count: current.invest.length })}
          </span>
          <br />
          {nameList(current.invest)}
        </p>
      )}
      {current.reject.length > 0 && (
        <p>
          <span className="font-medium text-foreground">
            {t("confirm.reject", { count: current.reject.length })}
          </span>
          <br />
          {nameList(current.reject)}
        </p>
      )}
      {current.none.length > 0 && (
        <p>
          <span className="font-medium text-foreground">
            {t("confirm.none", { count: current.none.length })}
          </span>
          <br />
          {nameList(current.none)}
        </p>
      )}
      <p className="text-foreground">
        {t.rich("confirm.irreversible", {
          b: (chunks) => <strong className="font-semibold">{chunks}</strong>,
        })}
      </p>
    </div>
  );

  const left = pendingPeople.length;

  // What each card says once instead of in every row.
  const pendingLine = pendingSubline(pendingPeople, today);
  const pendingSharedDate = pendingLine?.kind === "one";
  const resolvedCommon = resolvedShared(resolvedPeople, viewerId);
  const resolvedSub = [
    resolvedCommon.date ? t("resolved.sharedDate", { date: labels.short(resolvedCommon.date) }) : null,
    resolvedCommon.decider ? deciderText(resolvedCommon.decider, true) : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");

  // The viewer decides as the Field: the Field's own director or assistant, or an
  // administrator who can decide here without being a pastor.
  const viewerIsField =
    viewer === "field" || (viewer === "other" && request.people.some((person) => canDecidePerson(person)));

  const notices = buildNotices({
    invested: current.invest.map((person) => ({
      name: person.user_name ?? t("person.noName"),
      comment: marks[person.person_id]?.comment ?? "",
    })),
    rejected: current.reject.map((person) => ({ name: person.user_name ?? t("person.noName") })),
    actor: viewerName ?? t("preview.actorFallback"),
  });

  const showWindowCard =
    left > 0 && windowView !== null && windowView.start !== null && windowView.end !== null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <PageHeader
          breadcrumbs={[
            { label: t("breadcrumbList"), href: LIST_PATH },
            { label: title },
          ]}
        />
        {position >= 0 && order ? (
          <nav aria-label={t("nav.position", { index: position + 1, total: order.length })} className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={t("nav.prev")}
              disabled={!previous}
              onClick={() => go(previous)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="text-[13px] text-muted-foreground tabular-nums">
              {t("nav.position", { index: position + 1, total: order.length })}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={t("nav.next")}
              disabled={!next}
              onClick={() => go(next)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
            <span className="hidden text-[13px] text-muted-foreground sm:inline">
              {t.rich("nav.keys", {
                kbd: (chunks) => (
                  <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-[11px] text-foreground">
                    {chunks}
                  </kbd>
                ),
              })}
            </span>
          </nav>
        ) : null}
      </div>

      <RequestHeader
        title={title}
        request={request}
        people={people}
        today={today}
        window={windowView}
        nearest={nearest}
        labels={labels}
      />

      {after && (
        <div
          role="status"
          data-slot="after-banner"
          className="flex flex-col gap-3 rounded-xl bg-success/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-foreground">
            {t.rich("after.banner", {
              said: after.said,
              left: Math.max(0, after.left),
              b: (chunks) => <strong className="font-semibold">{chunks}</strong>,
            })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={LIST_PATH}>{t("backToList")}</Link>
            </Button>
            {after.next ? (
              <Button asChild size="sm">
                <Link href={`${LIST_PATH}/${encodeURIComponent(after.next.id)}`}>
                  {t("after.next", { name: after.next.where })}
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      )}

      {resolution && hasUnapplied(resolution) && (
        <ResolutionSummary
          resolution={resolution}
          people={request.people}
          onDismiss={() => setResolution(null)}
        />
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          {pendingPeople.length > 0 && (
            <DetailCard
              id="investiture-pending-heading"
              title={t("pending.title")}
              count={pendingPeople.length}
              subline={
                pendingLine?.kind === "one"
                  ? t(pendingLine.offset < 0 ? "pending.sub.oneLate" : "pending.sub.one", {
                      date: labels.short(pendingLine.date),
                      rel: labels.rel(pendingLine.offset),
                    })
                  : pendingLine?.kind === "many"
                    ? t("pending.sub.many", { count: pendingLine.count })
                    : undefined
              }
              action={
                decidable.length > 0 ? (
                  <Button type="button" size="sm" variant="outline" disabled={undecided.length === 0} onClick={investAll}>
                    {t("pending.investAll", { count: undecided.length })}
                  </Button>
                ) : undefined
              }
            >
              {blockedMessage && (
                <div className="px-4 pt-3.5">
                  <Alert variant="destructive">
                    <ShieldAlert aria-hidden="true" />
                    <AlertDescription>{blockedMessage}</AlertDescription>
                  </Alert>
                </div>
              )}
              {decidable.length === 0 && !blocked && (
                <p className="px-4 pt-3.5 text-sm text-muted-foreground">{t("blocked.notYours")}</p>
              )}
              <ul aria-label={t("pending.list")} className="divide-y">
                {pendingPeople.map((person) => {
                  const canDecide = decidable.some((d) => d.person_id === person.person_id);
                  return (
                    <PendingRow
                      key={person.person_id}
                      person={person}
                      meta={personMeta(person, !pendingSharedDate)}
                      decidable={canDecide}
                      mark={marks[person.person_id]}
                      onAction={(action) => setAction(person.person_id, action)}
                      onPatch={(patch) => setMarks((prev) => patchMark(prev, person.person_id, patch))}
                    />
                  );
                })}
              </ul>
            </DetailCard>
          )}

          {resolvedPeople.length > 0 && (
            <DetailCard
              id="investiture-resolved-heading"
              title={t("resolved.title")}
              count={resolvedPeople.length}
              subline={resolvedSub || undefined}
            >
              <ul aria-label={t("resolved.list")} className="divide-y">
                {resolvedPeople.map((person) => {
                  const reason = person.rejection_reason ?? typed[person.person_id]?.reason ?? null;
                  const comment = person.authorization_comment ?? typed[person.person_id]?.comment ?? null;
                  const quote =
                    person.status === "REJECTED_BY_SYSTEM"
                      ? { text: t("resolved.notes.system") }
                      : reason
                        ? { text: t("resolved.quote", { text: reason }), label: t("resolved.notes.reason") }
                        : comment
                          ? { text: t("resolved.quote", { text: comment }), label: t("resolved.notes.comment") }
                          : null;
                  return (
                    <ResolvedRow
                      key={person.person_id}
                      person={person}
                      meta={personMeta(person, !resolvedCommon.date)}
                      who={resolvedCommon.decider ? null : deciderText(deciderOf(person, viewerId), false)}
                      quote={quote}
                    />
                  );
                })}
              </ul>
            </DetailCard>
          )}
        </div>

        <aside
          aria-label={t("rail.label")}
          className="grid min-w-0 items-start gap-4 sm:grid-cols-2 xl:grid-cols-1"
        >
          {left > 0 && decidable.length > 0 && <NoticePreview notices={notices} />}
          <WhoDecides
            request={request}
            district={district}
            viewerId={viewerId}
            viewerName={viewerName}
            viewerIsField={viewerIsField}
            settingsHref={SETTINGS_PATH}
            canReadWindow={canReadWindow}
          />
          {showWindowCard && windowView && windowView.start && windowView.end ? (
            <WindowCard
              status={windowView}
              start={windowView.start}
              end={windowView.end}
              today={today}
              labels={labels}
            />
          ) : null}
        </aside>
      </div>

      {decidable.length > 0 && (
        <div
          role="region"
          aria-label={t("bar.region")}
          className="sticky bottom-4 z-10 flex flex-col gap-2 rounded-xl border bg-card p-3 shadow-card sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-muted-foreground tabular-nums" role="status">
            {check.ok
              ? t.rich("bar.summary", {
                  invest: current.invest.length,
                  reject: current.reject.length,
                  none: current.none.length,
                  b: (chunks) => <strong className="font-semibold text-foreground">{chunks}</strong>,
                })
              : check.reason === "bad_reasons"
                ? t("bar.needReason", { count: check.count ?? 0 })
                : t("bar.needMark")}
          </p>
          <Button type="button" disabled={!check.ok} onClick={() => setConfirmOpen(true)}>
            {t("bar.confirm", { count: current.marked })}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t("confirm.title", { count: current.marked })}
        description={confirmDescription}
        confirmLabel={t("confirm.action", { count: current.marked })}
        onConfirm={submit}
      />
    </div>
  );
}

// Message keys of «Lo decidió …»: the singular for a row, the plural for a card's header.
// Each entry is [with the date, without it].
const DECIDER_KEYS = {
  one: {
    you: ["resolved.by.you", "resolved.by.youNoDate"],
    person: ["resolved.by.person", "resolved.by.personNoDate"],
    somebody: ["resolved.by.somebody", "resolved.by.somebody"],
    system: ["resolved.by.system", "resolved.by.systemNoDate"],
    removed: ["resolved.by.removed", "resolved.by.removedNoDate"],
    closedYear: ["resolved.by.closedYear", "resolved.by.closedYearNoDate"],
  },
  many: {
    you: ["resolved.byMany.you", "resolved.byMany.youNoDate"],
    person: ["resolved.byMany.person", "resolved.byMany.personNoDate"],
    somebody: ["resolved.byMany.somebody", "resolved.byMany.somebody"],
    system: ["resolved.byMany.system", "resolved.byMany.systemNoDate"],
    removed: ["resolved.byMany.removed", "resolved.byMany.removedNoDate"],
    closedYear: ["resolved.byMany.closedYear", "resolved.byMany.closedYearNoDate"],
  },
} as const;
