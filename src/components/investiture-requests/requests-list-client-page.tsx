"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CalendarRange, MapPin, SearchX, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Segmented } from "@/components/shared/segmented";
import {
  EcclesiasticalYearSelect,
  type EcclesiasticalYear,
} from "@/components/shared/selectors/ecclesiastical-year-select";
import { UrlTabs, useUrlTab } from "@/components/shared/url-tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { InvestitureRequest } from "@/lib/api/investiture-requests";
import { cn } from "@/lib/utils";
import {
  VIEW_PARAM,
  VIEW_STORAGE_KEY,
  buildLead,
  matchesRequest,
  resolveView,
  sharedWindow,
  splitByTab,
  todayFromNow,
  viewToParam,
  windowStatus,
  type ListView,
  type RequestsTab,
  type ViewerKind,
  type WindowStatus,
} from "./agenda-model";
import { saveOrder } from "./request-order";
import { RequestsBoard } from "./requests-board";
import { useDayLabels } from "./use-day-labels";

export interface RequestsListLoadError {
  status: number | null;
  /** Backend error code, when the failure carried one. */
  code?: string | null;
  message: string;
}

export type RequestsAccess = "ok" | "not_authorizer" | "pastor_no_district" | "no_field";

export interface RequestsListClientPageProps {
  /** Pending and fully resolved requests of the year (`include_resolved`). */
  requests: InvestitureRequest[];
  /** Year being shown; null when the catalog has no usable year. */
  yearId: number | null;
  years: EcclesiasticalYear[];
  loadError: RequestsListLoadError | null;
  /** Server clock (ISO): the server render and the hydration agree on «hoy». */
  nowIso: string;
  viewer: ViewerKind;
  /** The viewer's role opens this screen at all (`investiture.authorize_requests`). */
  canViewRequests?: boolean;
  /** The viewer can read the window and pastors screen. */
  canReadWindow?: boolean;
  /** Super-admin only: the Fields to filter by. */
  fields?: Array<{ id: number; name: string }>;
  localFieldId?: number | null;
}

const BASE_PATH = "/dashboard/investiture-requests";

function subscribeStorage(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readStoredView(): string | null {
  try {
    return window.localStorage.getItem(VIEW_STORAGE_KEY);
  } catch {
    return null;
  }
}
const SETTINGS_PATH = "/dashboard/configuration/investiture";

/** Which empty state explains why there is nothing to decide here. */
export function resolveAccess(input: {
  canViewRequests: boolean;
  viewer: ViewerKind;
  loadError: RequestsListLoadError | null;
}): RequestsAccess {
  if (!input.canViewRequests) return "not_authorizer";
  if (input.loadError?.status === 403) {
    if (input.viewer === "pastor") return "pastor_no_district";
    if (input.viewer === "field") return "no_field";
    return "not_authorizer";
  }
  return "ok";
}

export function RequestsListClientPage({
  requests,
  yearId,
  years,
  loadError,
  nowIso,
  viewer,
  canViewRequests = true,
  canReadWindow = false,
  fields = [],
  localFieldId = null,
}: RequestsListClientPageProps) {
  const t = useTranslations("queues.investitures.list");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab: RequestsTab = useUrlTab("tab", "pending") === "resolved" ? "resolved" : "pending";
  const viewParam = searchParams?.get(VIEW_PARAM) ?? null;

  // The URL wins; otherwise what the person chose last time (read from the browser, never on the server).
  const storedView = useSyncExternalStore(subscribeStorage, readStoredView, () => null);
  const [chosen, setChosen] = useState<ListView | null>(null);
  const view: ListView = viewParam ? resolveView(viewParam, null) : (chosen ?? resolveView(null, storedView));
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("");

  function changeView(next: ListView) {
    setChosen(next);
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, viewToParam(next));
    } catch {
      // Not saved; the URL still carries it.
    }
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.set(VIEW_PARAM, viewToParam(next));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  const today = useMemo(() => todayFromNow(nowIso), [nowIso]);
  const currentYear = useMemo(() => Number(today.slice(0, 4)) || null, [today]);
  const labels = useDayLabels(currentYear);
  const window_ = useMemo(() => windowStatus(sharedWindow(requests), today), [requests, today]);
  const lead = useMemo(() => buildLead(requests, today), [requests, today]);
  const { pending, resolved } = useMemo(() => splitByTab(requests), [requests]);

  const source = tab === "pending" ? pending : resolved;
  const districts = useMemo(() => {
    const seen = new Map<string, string>();
    for (const request of requests) {
      const name = request.district_name?.trim();
      if (!name) continue;
      seen.set(request.district_id != null ? String(request.district_id) : name, name);
    }
    return [...seen.entries()]
      .map(([value, name]) => ({ value, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [requests]);

  const visible = useMemo(
    () =>
      source.filter((request) => {
        if (district) {
          const key = request.district_id != null ? String(request.district_id) : (request.district_name ?? "");
          if (key !== district) return false;
        }
        return matchesRequest(request, search);
      }),
    [source, district, search],
  );
  const filtering = district !== "" || search.trim() !== "";

  const access = resolveAccess({ canViewRequests, viewer, loadError });
  const failed = loadError !== null && access === "ok";
  const ready = access === "ok" && !loadError && yearId !== null;

  function handleYearChange(nextYearId: number | null) {
    if (nextYearId === null || nextYearId === yearId) return;
    router.push(`${BASE_PATH}?year=${nextYearId}`);
  }

  function handleFieldChange(value: string) {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    if (value) params.set("local_field_id", value);
    else params.delete("local_field_id");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const onOrder = useCallback(
    (entries: Parameters<typeof saveOrder>[1]) => saveOrder(yearId, entries),
    [yearId],
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("title")}
        description={ready ? <Lead lead={lead} window={window_} labels={labels} /> : t("description")}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {canReadWindow ? (
              <Link
                href={SETTINGS_PATH}
                className="text-primary text-sm underline-offset-4 hover:underline"
              >
                {t("windowLink")}
              </Link>
            ) : null}
            <div className="w-56">
              <EcclesiasticalYearSelect
                value={yearId}
                onChange={handleYearChange}
                years={years}
                activeOnly={false}
                placeholder={t("yearPlaceholder")}
              />
            </div>
          </div>
        }
      />

      {access === "pastor_no_district" && (
        <EmptyState
          icon={MapPin}
          title={t("access.pastorNoDistrict.title")}
          description={t("access.pastorNoDistrict.description")}
        />
      )}

      {access === "no_field" && (
        <EmptyState
          icon={MapPin}
          title={t("access.noField.title")}
          description={t("access.noField.description")}
        />
      )}

      {access === "not_authorizer" && (
        <EmptyState
          icon={ShieldCheck}
          title={canReadWindow ? t("access.notAuthorizer.titleConfigure") : t("access.notAuthorizer.title")}
          description={t("access.notAuthorizer.description")}
        >
          {canReadWindow ? (
            <Button asChild variant="outline" size="sm">
              <Link href={SETTINGS_PATH}>{t("access.notAuthorizer.link")}</Link>
            </Button>
          ) : null}
        </EmptyState>
      )}

      {failed && loadError && (
        <ErrorState
          retry
          title={t("error.title")}
          description={loadError.message}
          detail={loadError.status !== null ? { code: loadError.status } : undefined}
        />
      )}

      {access === "ok" && !loadError && yearId === null && (
        <EmptyState
          icon={CalendarRange}
          title={t("access.noYear.title")}
          description={t("access.noYear.description")}
        />
      )}

      {ready && (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <UrlTabs
              className="min-w-0 flex-1"
              ariaLabel={t("tabs.label")}
              defaultValue="pending"
              tabs={[
                { value: "pending", label: t("tabs.pending"), count: pending.length },
                { value: "resolved", label: t("tabs.resolved"), count: resolved.length },
              ]}
            />
            <Segmented<ListView>
              label={t("view.label")}
              value={view}
              onChange={changeView}
              className="max-sm:w-full max-sm:[&>button]:min-h-10 max-sm:[&>button]:flex-1"
              options={[
                { value: "agenda", label: t("view.agenda") },
                { value: "section", label: t("view.section") },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-end gap-3">
            {fields.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="investiture-field" className="text-xs text-muted-foreground">
                  {t("filters.field")}
                </Label>
                <NativeSelect
                  id="investiture-field"
                  value={localFieldId ? String(localFieldId) : ""}
                  onChange={(event) => handleFieldChange(event.target.value)}
                >
                  <option value="">{t("filters.allFields")}</option>
                  {fields.map((field) => (
                    <option key={field.id} value={field.id}>
                      {field.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : null}
            {viewer !== "pastor" || districts.length > 1 ? (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="investiture-district" className="text-xs text-muted-foreground">
                  {t("filters.district")}
                </Label>
                <NativeSelect
                  id="investiture-district"
                  value={district}
                  onChange={(event) => setDistrict(event.target.value)}
                >
                  <option value="">{t("filters.allDistricts")}</option>
                  {districts.map((entry) => (
                    <option key={entry.value} value={entry.value}>
                      {entry.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ) : null}
            <div className="flex w-full flex-col gap-1.5 sm:w-72">
              <Label htmlFor="investiture-search" className="text-xs text-muted-foreground">
                {t("filters.searchLabel")}
              </Label>
              <Input
                id="investiture-search"
                type="search"
                value={search}
                placeholder={t("filters.search")}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          {source.length === 0 && tab === "pending" && (
            <EmptyState
              icon={ShieldCheck}
              title={t("empty.pendingTitle")}
              description={t("empty.pendingText", { presented: lead.presented })}
            >
              {resolved.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const params = new URLSearchParams(searchParams?.toString() ?? "");
                    params.set("tab", "resolved");
                    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
                  }}
                >
                  {t("empty.seeResolved", { count: resolved.length })}
                </Button>
              ) : null}
            </EmptyState>
          )}

          {source.length === 0 && tab === "resolved" && (
            <EmptyState
              icon={ShieldCheck}
              title={t("empty.resolvedTitle")}
              description={t("empty.resolvedText")}
            />
          )}

          {source.length > 0 && visible.length === 0 && (
            <EmptyState
              variant="no-results"
              icon={SearchX}
              title={t("empty.filteredTitle")}
              description={t("empty.filteredText")}
            >
              {filtering ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setDistrict("");
                  }}
                >
                  {t("empty.clearFilters")}
                </Button>
              ) : null}
            </EmptyState>
          )}

          {visible.length > 0 && (
            <>
              <RequestsBoard
                view={view}
                tab={tab}
                requests={visible}
                today={today}
                window={window_}
                viewer={viewer}
                currentYear={currentYear}
                onOrder={onOrder}
              />
              <p className="hidden text-[13px] text-muted-foreground sm:block">
                {t.rich("hint.move", { kbd: kbdChunk })} · {t.rich("hint.open", { kbd: kbdChunk })}
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}

function kbdChunk(chunks: ReactNode) {
  return (
    <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-[11px] text-foreground">
      {chunks}
    </kbd>
  );
}

/** One sentence, no tiles: who waits, when the window closes, what already passed. */
function Lead({
  lead,
  window,
  labels,
}: {
  lead: ReturnType<typeof buildLead>;
  window: WindowStatus | null;
  labels: ReturnType<typeof useDayLabels>;
}) {
  const t = useTranslations("queues.investitures.list.lead");
  const chunks = {
    b: (parts: ReactNode) => <strong className="font-semibold text-foreground">{parts}</strong>,
    w: (parts: ReactNode) => (
      <strong
        className={cn(
          "font-semibold",
          window?.kind === "closing" ? "text-warning-foreground dark:text-warning" : "text-foreground",
        )}
      >
        {parts}
      </strong>
    ),
    bad: (parts: ReactNode) => <strong className="font-semibold text-destructive">{parts}</strong>,
  };

  const end = window?.end ? labels.long(window.end) : "";
  const start = window?.start ? labels.long(window.start) : "";

  let windowText: ReactNode = null;
  if (window?.kind === "open" || window?.kind === "closing") {
    windowText = window.end
      ? window.left !== null
        ? t.rich("windowOpen", { ...chunks, date: end, left: window.left })
        : t.rich("windowOpenNoCount", { ...chunks, date: end })
      : null;
  } else if (window?.kind === "closed" && window.end) {
    windowText = t.rich("windowClosed", { ...chunks, date: end });
  } else if (window?.kind === "not_started" && start) {
    windowText = t.rich("windowNotStarted", { ...chunks, date: start });
  }

  return (
    <span data-slot="investiture-lead">
      {lead.people > 0
        ? t.rich("waiting", { ...chunks, people: lead.people, sections: lead.sections })
        : t.rich("nobody", { ...chunks, presented: lead.presented })}{" "}
      {windowText}
      {lead.overdue > 0 ? <> {t.rich("overdue", { ...chunks, count: lead.overdue })}</> : null}
    </span>
  );
}
