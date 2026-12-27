"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronRight, Landmark, MapPin, Plus, UserPlus } from "lucide-react";

import { CoordinationAssignDialog } from "@/components/coordination/coordination-assign-dialog";
import {
  CoordinationEditDatesDialog,
  CoordinationTerminateDialog,
} from "@/components/coordination/coordination-assignment-dialogs";
import {
  CoordinationFieldProvider,
  type AssignPreset,
  type CoordinationActions,
} from "@/components/coordination/coordination-context";
import { CoordinationFieldSummary } from "@/components/coordination/coordination-field-summary";
import { CoordinationPeople } from "@/components/coordination/coordination-people";
import { CoordinationPersonSheet } from "@/components/coordination/coordination-person-sheet";
import { CoordinationSkeleton } from "@/components/coordination/coordination-skeleton";
import { CoordinationSuggestDialog } from "@/components/coordination/coordination-suggest-dialog";
import { CoordinationTerritory } from "@/components/coordination/coordination-territory";
import { ReadOnlyLine, RoleHelp } from "@/components/coordination/coordination-ui";
import {
  CoordinationAddToZoneDialog,
  CoordinationCreateZoneDialog,
  CoordinationRenameZoneDialog,
  CoordinationToggleZoneDialog,
  CoordinationZoneDistrictsDialog,
} from "@/components/coordination/coordination-zone-dialogs";
import {
  CoordinationEndGroups,
  CoordinationZoneGroups,
  FREE_GROUP_ID,
} from "@/components/coordination/coordination-zone-groups";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { UrlTabs } from "@/components/shared/url-tabs";
import { Button } from "@/components/ui/button";
import {
  getCoordinationFieldCoverage,
  listCoordinationCoverage,
  type CoordinationAssignment,
  type CoordinationDistrict,
  type CoordinationFieldCoverage,
  type CoordinationFieldRollup,
  type CoordinationZone,
} from "@/lib/api/coordination";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import type { AdminTerritoryScope } from "@/lib/auth/territory-scope";
import { coordinators, slotOf } from "@/lib/coordination/coverage";
import { todayInDisplayZone } from "@/lib/format-locale";

type Tab = "zones" | "people";

type Loaded<K, T> = { key: K; data: T | null; failure: ErrorStateFromError | null; at: Date | null };

type Crumb = { key: string; label: string; href?: string };

function parseId(value: string | null): number | null {
  if (!value) return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function Header({
  crumbs,
  context,
  actions,
  readOnly,
  tabs,
}: {
  crumbs: Crumb[];
  context: ReactNode;
  actions?: ReactNode;
  readOnly: boolean;
  tabs?: ReactNode;
}) {
  const t = useTranslations("coordination");
  return (
    <header className="space-y-3">
      {crumbs.length > 0 ? (
        <nav aria-label={t("header.crumbsLabel")}>
          <ol className="flex flex-wrap items-center gap-1 text-sm">
            {crumbs.map((crumb, index) => {
              const last = index === crumbs.length - 1;
              return (
                <li key={crumb.key} className="flex items-center gap-1">
                  {index > 0 ? <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden /> : null}
                  {crumb.href && !last ? (
                    <Link
                      href={crumb.href}
                      scroll={false}
                      className="rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current={last ? "location" : undefined} className="font-medium text-foreground">
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="font-semibold text-2xl text-foreground tracking-tight">{t("page.title")}</h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-sm">
            <MapPin className="size-3.5" aria-hidden />
            {context}
          </p>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div> : null}
      </div>
      {readOnly ? <ReadOnlyLine /> : null}
      {tabs}
    </header>
  );
}

type DialogState =
  | { kind: "assign"; preset: AssignPreset }
  | { kind: "terminate"; assignment: CoordinationAssignment }
  | { kind: "editDates"; assignment: CoordinationAssignment }
  | { kind: "createZone"; districtIds: number[] }
  | { kind: "renameZone"; zone: CoordinationZone }
  | { kind: "zoneDistricts"; zone: CoordinationZone }
  | { kind: "addToZone"; district: CoordinationDistrict }
  | { kind: "toggleZone"; zone: CoordinationZone }
  | { kind: "suggest" }
  | null;

/** One field: header, summary + zones + end groups or «Personas», every dialog and the person sheet. */
function FieldView({
  header,
  coverage,
  loading,
  failure,
  staleAt,
  manage,
  canOpenUsers,
  tab,
  peopleHref,
  onRetry,
  onChanged,
}: {
  header: Omit<Parameters<typeof Header>[0], "actions">;
  coverage: CoordinationFieldCoverage | null;
  loading: boolean;
  failure: ErrorStateFromError | null;
  staleAt: Date | null;
  manage: boolean;
  canOpenUsers: boolean;
  tab: Tab;
  peopleHref: string;
  onRetry: () => void;
  onChanged: () => Promise<void>;
}) {
  const t = useTranslations("coordination");
  const router = useRouter();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [personId, setPersonId] = useState<string | null>(null);
  const close = useCallback(() => setDialog(null), []);

  const actions = useMemo<CoordinationActions>(
    () => ({
      assign: (preset = {}) => setDialog({ kind: "assign", preset }),
      replace: (assignment) => {
        const slot = slotOf(assignment);
        setDialog({ kind: "assign", preset: { ...(slot ? { slot } : {}), replacing: assignment } });
      },
      terminate: (assignment) => setDialog({ kind: "terminate", assignment }),
      editDates: (assignment) => setDialog({ kind: "editDates", assignment }),
      openPerson: (userId) => setPersonId(userId),
      createZone: (districtIds = []) => setDialog({ kind: "createZone", districtIds }),
      renameZone: (zone) => setDialog({ kind: "renameZone", zone }),
      zoneDistricts: (zone) => setDialog({ kind: "zoneDistricts", zone }),
      addToZone: (district) => setDialog({ kind: "addToZone", district }),
      toggleZone: (zone) => setDialog({ kind: "toggleZone", zone }),
      suggestGeneral: () => setDialog({ kind: "suggest" }),
      scrollToFree: () => {
        const target = document.getElementById(FREE_GROUP_ID);
        if (!target) return;
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        document.getElementById(`${FREE_GROUP_ID}-title`)?.focus({ preventScroll: true });
      },
    }),
    [],
  );

  const value = useMemo(
    () => (coverage ? { coverage, manage, canOpenUsers, actions } : null),
    [coverage, manage, canOpenUsers, actions],
  );

  const headerActions =
    manage && coverage ? (
      <>
        <Button type="button" variant="outline" onClick={() => actions.createZone()}>
          <Plus aria-hidden />
          {t("header.newZone")}
        </Button>
        <Button type="button" onClick={() => actions.assign()}>
          <UserPlus aria-hidden />
          {t("header.assign")}
        </Button>
      </>
    ) : undefined;

  return (
    <div className="space-y-6">
      <Header {...header} actions={headerActions} />

      {loading ? (
        <CoordinationSkeleton variant="field" />
      ) : !coverage || !value ? (
        <ErrorState
          kind={failure?.kind ?? "error"}
          detail={failure?.detail}
          title={t("load.title")}
          icon={Landmark}
          onRetry={onRetry}
        />
      ) : (
        <CoordinationFieldProvider value={value}>
          {failure && staleAt ? <StaleDataNotice at={staleAt} onRetry={onRetry} /> : null}
          {tab === "people" ? (
            <CoordinationPeople />
          ) : (
            <div className="space-y-6">
              <CoordinationFieldSummary onShowPeople={() => router.replace(peopleHref, { scroll: false })} />
              <CoordinationZoneGroups />
              <CoordinationEndGroups />
              <RoleHelp showLink={manage && canOpenUsers} />
            </div>
          )}

          <CoordinationPersonSheet userId={personId} onClose={() => setPersonId(null)} />

          {manage ? (
            <>
              <CoordinationAssignDialog
                coverage={coverage}
                preset={dialog?.kind === "assign" ? dialog.preset : null}
                onClose={close}
                onChanged={onChanged}
              />
              <CoordinationTerminateDialog
                coverage={coverage}
                assignment={dialog?.kind === "terminate" ? dialog.assignment : null}
                onClose={close}
                onChanged={onChanged}
              />
              <CoordinationEditDatesDialog
                coverage={coverage}
                assignment={dialog?.kind === "editDates" ? dialog.assignment : null}
                onClose={close}
                onChanged={onChanged}
              />
              <CoordinationCreateZoneDialog
                coverage={coverage}
                districtIds={dialog?.kind === "createZone" ? dialog.districtIds : null}
                onClose={close}
                onChanged={onChanged}
              />
              <CoordinationRenameZoneDialog
                coverage={coverage}
                zone={dialog?.kind === "renameZone" ? dialog.zone : null}
                onClose={close}
                onChanged={onChanged}
              />
              <CoordinationZoneDistrictsDialog
                coverage={coverage}
                zone={dialog?.kind === "zoneDistricts" ? dialog.zone : null}
                onClose={close}
                onChanged={onChanged}
              />
              <CoordinationAddToZoneDialog
                coverage={coverage}
                district={dialog?.kind === "addToZone" ? dialog.district : null}
                onClose={close}
                onChanged={onChanged}
                onNewZone={(districtId) => setDialog({ kind: "createZone", districtIds: [districtId] })}
              />
              <CoordinationToggleZoneDialog
                coverage={coverage}
                zone={dialog?.kind === "toggleZone" ? dialog.zone : null}
                onClose={close}
                onChanged={onChanged}
              />
              <CoordinationSuggestDialog
                coverage={coverage}
                open={dialog?.kind === "suggest"}
                onClose={close}
                onChanged={onChanged}
              />
            </>
          ) : null}
        </CoordinationFieldProvider>
      )}
    </div>
  );
}

/**
 * Coordinación V2 «Cobertura por zona». The local field lands on its own map;
 * union, division, administration and super admin start from the table of
 * fields and drill down (`?local_field_id=`, `?union_id=`). Writing needs the
 * `coordination.manage` capability and the field's `can_manage`.
 */
export function CoordinationScreen({
  territoryScope,
  canManage,
  canOpenUsers,
}: {
  territoryScope: AdminTerritoryScope;
  canManage: boolean;
  canOpenUsers: boolean;
}) {
  const t = useTranslations("coordination");
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const fixedFieldId = territoryScope.level === "local_field" ? territoryScope.localFieldId : null;
  const fieldId = fixedFieldId ?? parseId(searchParams?.get("local_field_id") ?? null);
  const unionFilter = fixedFieldId === null ? parseId(searchParams?.get("union_id") ?? null) : null;
  const tab: Tab = searchParams?.get("tab") === "people" ? "people" : "zones";
  const byUnion = territoryScope.level === "division" || territoryScope.level === "all";

  const hrefWith = useCallback(
    (params: { local_field_id?: number | null; union_id?: number | null; tab?: Tab }) => {
      const next = new URLSearchParams();
      if (params.union_id) next.set("union_id", String(params.union_id));
      if (params.local_field_id && fixedFieldId === null) next.set("local_field_id", String(params.local_field_id));
      if (params.tab === "people") next.set("tab", "people");
      const qs = next.toString();
      return qs ? `${pathname}?${qs}` : (pathname ?? "");
    },
    [pathname, fixedFieldId],
  );

  // ── Table of fields (not for a local field, which lands on its own) ──
  const [list, setList] = useState<Loaded<"list", CoordinationFieldRollup[]> | null>(null);
  const listRequest = useRef(0);
  const reloadList = useCallback(async () => {
    if (fixedFieldId !== null) return;
    const id = ++listRequest.current;
    try {
      const data = await listCoordinationCoverage();
      if (id !== listRequest.current) return;
      setList({ key: "list", data, failure: null, at: new Date() });
    } catch (error) {
      if (id !== listRequest.current) return;
      setList((prev) => ({ key: "list", data: prev?.data ?? null, failure: errorStateFromError(error), at: prev?.at ?? null }));
    }
  }, [fixedFieldId]);

  useEffect(() => {
    void reloadList();
  }, [reloadList]);

  // ── One field ──
  const [field, setField] = useState<Loaded<number, CoordinationFieldCoverage> | null>(null);
  const fieldRequest = useRef(0);
  const reloadField = useCallback(async () => {
    if (fieldId === null) return;
    const id = ++fieldRequest.current;
    try {
      const data = await getCoordinationFieldCoverage(fieldId);
      if (id !== fieldRequest.current) return;
      setField({ key: fieldId, data, failure: null, at: new Date() });
    } catch (error) {
      if (id !== fieldRequest.current) return;
      setField((prev) => {
        const same = prev?.key === fieldId;
        return {
          key: fieldId,
          data: same ? prev.data : null,
          failure: errorStateFromError(error),
          at: same ? prev.at : null,
        };
      });
    }
  }, [fieldId]);

  useEffect(() => {
    void reloadField();
  }, [reloadField]);

  const onChanged = useCallback(async () => {
    await reloadField();
    if (fixedFieldId === null) void reloadList();
  }, [reloadField, reloadList, fixedFieldId]);

  // ── Crumbs ──
  const fields = list?.data ?? [];
  const rootLabel =
    territoryScope.level === "all"
      ? t("header.allSystem")
      : territoryScope.level === "division"
        ? (territoryScope.divisionName ?? t("header.divisionFallback"))
        : territoryScope.level === "union"
          ? (territoryScope.unionName ?? fields[0]?.union_name ?? t("header.unionFallback"))
          : "";
  const fieldData = field?.key === fieldId ? field.data : null;
  const unionOfView = fieldData
    ? { id: fieldData.local_field.union_id, name: fieldData.local_field.union_name }
    : unionFilter !== null
      ? { id: unionFilter, name: fields.find((f) => f.union_id === unionFilter)?.union_name ?? null }
      : null;

  const crumbs: Crumb[] = [];
  if (fixedFieldId === null) {
    crumbs.push({ key: "root", label: rootLabel, href: hrefWith({}) });
    if (byUnion && unionOfView?.id) {
      crumbs.push({
        key: `union-${unionOfView.id}`,
        label: unionOfView.name ?? t("header.unionFallback"),
        href: hrefWith({ union_id: unionOfView.id }),
      });
    }
    if (fieldId !== null) {
      crumbs.push({ key: `field-${fieldId}`, label: fieldData?.local_field.name ?? fields.find((f) => f.local_field_id === fieldId)?.name ?? "" });
    }
  }

  // ── Field view ──
  if (fieldId !== null) {
    const loading = field?.key !== fieldId;
    const manage = Boolean(canManage && fieldData?.can_manage);
    const summary = fieldData?.summary;
    const people = fieldData ? coordinators(fieldData).filter((row) => row.holding.length > 0).length : undefined;
    const context = fieldData ? (
      <>
        <b className="font-semibold text-foreground">{fieldData.local_field.name}</b>
        {fieldData.local_field.union_name ? <span>{fieldData.local_field.union_name}</span> : null}
        {summary ? (
          <span className="tabular-nums">
            {t("header.fieldContext", { districts: summary.districts, clubs: summary.clubs, sections: summary.sections })}
          </span>
        ) : null}
      </>
    ) : (
      <span>{crumbs[crumbs.length - 1]?.label ?? ""}</span>
    );
    const zonesHref = hrefWith({ local_field_id: fieldId, union_id: unionFilter });
    const peopleHref = hrefWith({ local_field_id: fieldId, union_id: unionFilter, tab: "people" });

    return (
      <FieldView
        key={fieldId}
        header={{
          crumbs,
          context,
          readOnly: Boolean(fieldData) && !manage,
          tabs: (
            <UrlTabs
              ariaLabel={t("tabs.label")}
              defaultValue="zones"
              value={tab}
              tabs={[
                { value: "zones", label: t("tabs.zones"), href: zonesHref },
                {
                  value: "people",
                  label: t("tabs.people"),
                  href: peopleHref,
                  ...(people !== undefined ? { count: people } : {}),
                },
              ]}
            />
          ),
        }}
        coverage={fieldData}
        loading={loading}
        failure={field?.key === fieldId ? field.failure : null}
        staleAt={field?.key === fieldId ? field.at : null}
        manage={manage}
        canOpenUsers={canOpenUsers}
        tab={tab}
        peopleHref={peopleHref}
        onRetry={() => void reloadField()}
        onChanged={onChanged}
      />
    );
  }

  // ── Territory view ──
  const loadingList = list === null;
  const shown = unionFilter !== null ? fields.filter((f) => f.union_id === unionFilter) : fields;
  const territoryName = unionFilter !== null ? (unionOfView?.name ?? rootLabel) : rootLabel;
  const readOnly = !canManage || (fields.length > 0 && fields.every((f) => !f.can_manage));

  return (
    <div className="space-y-6">
      <Header
        crumbs={crumbs}
        readOnly={!loadingList && readOnly}
        context={
          <>
            <b className="font-semibold text-foreground">{territoryName}</b>
            {list?.data ? <span>{t("header.fieldsCount", { count: shown.length })}</span> : null}
          </>
        }
      />
      {loadingList ? (
        <CoordinationSkeleton variant="territory" />
      ) : !list.data ? (
        <ErrorState
          kind={list.failure?.kind ?? "error"}
          detail={list.failure?.detail}
          title={t("load.fieldsTitle")}
          icon={Landmark}
          onRetry={() => void reloadList()}
        />
      ) : shown.length === 0 ? (
        <EmptyState icon={Landmark} title={t("territory.emptyTitle")} description={t("territory.emptyDescription")} />
      ) : (
        <>
          {list.failure && list.at ? <StaleDataNotice at={list.at} onRetry={() => void reloadList()} /> : null}
          <CoordinationTerritory
            name={territoryName}
            fields={shown}
            today={todayInDisplayZone()}
            groupByUnion={byUnion && unionFilter === null}
            hrefOf={(f) => hrefWith({ local_field_id: f.local_field_id, union_id: unionFilter })}
          />
        </>
      )}
    </div>
  );
}
