"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { BookOpen, Info, Search, SearchX, Users } from "lucide-react";
import { toast } from "sonner";

import { CertificationFigures } from "@/components/certifications/certification-figures";
import { useCertDates } from "@/components/certifications/certification-format";
import { CertificationHeader } from "@/components/certifications/certification-header";
import { CertificationPersonSheet } from "@/components/certifications/certification-person-sheet";
import { CertificationSituationGroup } from "@/components/certifications/certification-situation-group";
import { useQueueNavigation } from "@/components/review-queues/use-queue-navigation";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { ErrorState } from "@/components/shared/error-state";
import { InlineNotice } from "@/components/shared/inline-notice";
import { ReasonDialog } from "@/components/shared/reason-dialog";
import { StaleDataNotice } from "@/components/shared/stale-data-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/client";
import { listCertificationEnrollments, withdrawUserFromCertification } from "@/lib/api/certifications";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import {
  activeCount,
  enrollmentFullName,
  groupBySituation,
  isLate,
  withdrawBlock,
  type CertificationEnrollmentRow,
  type CertificationEnrollmentsPage,
  type EnrollmentCounts,
  type EnrollmentScope,
  type FigureKey,
} from "@/lib/certifications/enrollments";
import type { CertificationVersionSummary } from "@/lib/certifications/program";

/** The backend reason is 3-500 characters (B4). */
export const WITHDRAW_REASON_MIN = 3;
export const WITHDRAW_REASON_MAX = 500;
const SEARCH_DELAY_MS = 300;

const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

export type FollowUpCertification = {
  certification_id: number;
  name: string;
  version: CertificationVersionSummary | null;
  modules_count: number;
  requirements_count: number;
};

function errorCode(error: unknown): string | null {
  if (!(error instanceof ApiError) || !error.payload || typeof error.payload !== "object") return null;
  const payload = error.payload as { code?: unknown; error?: { code?: unknown } };
  if (typeof payload.code === "string") return payload.code;
  if (typeof payload.error?.code === "string") return payload.error.code;
  return null;
}

/** A quiet block inside a card: icon, title, text and an optional action (mockup `ui.msg`). */
function BlockMessage({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: typeof Users;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div role="status" className="flex flex-col items-start gap-1.5 rounded-xl bg-card p-4 shadow-card sm:p-5">
      <Icon aria-hidden className="size-[18px] text-muted-foreground" />
      <p className="font-semibold text-foreground text-sm">{title}</p>
      {text ? <p className="max-w-2xl text-muted-foreground text-sm">{text}</p> : null}
      {action ? <div className="mt-1.5">{action}</div> : null}
    </div>
  );
}

function ListSkeleton({ label }: { label: string }) {
  return (
    <DataTableShell aria-busy="true" aria-label={label} data-testid="cert-list-loading">
      <div className="hidden grid-cols-[28%_1fr_6rem_8rem] gap-4 border-b px-3 py-3 md:grid">
        {[40, 30, 60, 60].map((w, i) => (
          <Skeleton key={i} className="h-3" style={{ width: `${w}%` }} />
        ))}
      </div>
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto] gap-4 border-b px-3 py-4 last:border-b-0 md:grid-cols-[28%_1fr_6rem_8rem]">
          <Skeleton className="h-3.5" style={{ width: `${[72, 58, 84, 64, 76, 60, 70][i]}%` }} />
          <Skeleton className="hidden h-3.5 md:block" style={{ width: `${[58, 84, 64, 76, 60, 72, 66][i]}%` }} />
          <Skeleton className="ml-auto h-3.5 w-14" />
          <Skeleton className="ml-auto hidden h-3.5 w-16 md:block" />
        </div>
      ))}
    </DataTableShell>
  );
}

/**
 * Certificaciones V2 «Seguimiento por situación»: who needs something and from
 * whom. Five figures that filter, the people grouped by situation (one row per
 * person, with its state and ONE next step), and the person in a side sheet
 * with j/k. Loads the whole scope in one request (B1, up to 500 rows).
 */
export function CertificationFollowUp({
  certification,
  canReview,
  canWithdraw,
  canConfigure,
  breadcrumbs,
}: {
  certification: FollowUpCertification;
  /** Opens Bandejas › Certificaciones (`certifications-reviews`). */
  canReview: boolean;
  /** `certifications-list` › `withdraw`. */
  canWithdraw: boolean;
  /** `catalogs-certifications`. */
  canConfigure: boolean;
  breadcrumbs?: { label: string; href?: string }[];
}) {
  const t = useTranslations("evaluation.certYear.certifications");
  const dates = useCertDates();
  const certificationId = certification.certification_id;

  const [fieldId, setFieldId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [figure, setFigure] = useState<FigureKey | null>(null);
  const [closedOpen, setClosedOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<CertificationEnrollmentRow | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const key = `${fieldId ?? "all"}|${search}|${attempt}`;
  const [result, setResult] = useState<{
    key: string;
    page: CertificationEnrollmentsPage | null;
    failure: ErrorStateFromError | null;
  } | null>(null);
  const [lastGood, setLastGood] = useState<{ page: CertificationEnrollmentsPage; at: Date } | null>(null);
  /** Counts of the last load without a search: the header's «inscritos activos». */
  const [unsearched, setUnsearched] = useState<EnrollmentCounts | null>(null);
  /** The scope comes with every page; kept so the selector survives a failed reload. */
  const [scope, setScope] = useState<EnrollmentScope | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    listCertificationEnrollments(certificationId, { search, localFieldId: fieldId })
      .then((page) => {
        if (cancelled) return;
        setResult({ key, page, failure: null });
        setLastGood({ page, at: new Date() });
        setScope(page.scope);
        if (!search) setUnsearched(page.counts);
      })
      .catch((error: unknown) => {
        if (!cancelled) setResult({ key, page: null, failure: errorStateFromError(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [certificationId, fieldId, search, key]);

  const current = result && result.key === key ? result : null;
  const loading = current === null;
  const failure = current?.failure ?? null;
  const page = current?.page ?? lastGood?.page ?? null;
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const fields = scope?.local_fields ?? [];
  const many = fields.length > 1;
  const pickedField = fieldId === null ? null : (fields.find((f) => f.local_field_id === fieldId) ?? null);
  const where = pickedField
    ? t("where.field", { name: pickedField.name })
    : fields.length === 1
      ? t("where.field", { name: fields[0].name })
      : t(`where.${scope?.type ?? "NONE"}`);

  const items = useMemo(() => page?.items ?? [], [page]);
  const groups = useMemo(() => groupBySituation(items, figure), [items, figure]);
  const late = useMemo(() => items.filter((row) => isLate(row, dates.today)).length, [items, dates.today]);
  const expanded = useCallback(
    (situation: string) => situation !== "cerrado" || closedOpen || figure === "certified",
    [closedOpen, figure],
  );
  const orderedIds = useMemo(
    () => groups.filter((g) => expanded(g.situation)).flatMap((g) => g.rows.map((row) => String(row.enrollment_id))),
    [groups, expanded],
  );
  const selectId = useCallback((id: string | null) => setSelectedId(id === null ? null : Number(id)), []);
  const navigation = useQueueNavigation(orderedIds, selectedId === null ? null : String(selectedId), selectId);
  const selectedRow = selectedId === null ? null : (items.find((row) => row.enrollment_id === selectedId) ?? null);

  const toggleFigure = (next: FigureKey) => setFigure((prev) => (prev === next ? null : next));
  const clearAll = () => {
    setFigure(null);
    setQuery("");
    setSearch("");
    setFieldId(null);
  };

  async function confirmWithdraw(reason: string) {
    const target = withdrawTarget;
    if (!target || withdrawBlock(target, canWithdraw)) return;
    setWithdrawing(true);
    try {
      await withdrawUserFromCertification(target.user_id, certificationId, reason);
      toast.success(t("withdraw.done", { name: enrollmentFullName(target) }));
      setWithdrawTarget(null);
      reload();
    } catch (error) {
      const code = errorCode(error);
      const status = error instanceof ApiError ? error.status : 0;
      if (code === "CERT_ENROLLMENT_NOT_ABANDONABLE" || status === 409) {
        toast.error(t("withdraw.errors.notAbandonable"));
        setWithdrawTarget(null);
        reload();
      } else if (status === 404) {
        toast.error(t("withdraw.errors.notFound"));
        setWithdrawTarget(null);
        reload();
      } else if (status === 403) {
        toast.error(t("withdraw.errors.forbidden"));
      } else {
        toast.error(t("withdraw.errors.failed"));
      }
    } finally {
      setWithdrawing(false);
    }
  }

  const activeFigureLabel = figure ? t(`figures.${figure}`) : null;
  const showFigures = !(failure && !page);
  const counts = page?.counts ?? null;

  let list: ReactNode;
  if (!page && loading) {
    list = <ListSkeleton label={t("states.loading")} />;
  } else if (!page && failure) {
    list = (
      <div className="rounded-xl bg-card p-2 shadow-card">
        <ErrorState {...failure} variant="inline" title={t("states.loadFailed")} onRetry={reload} />
      </div>
    );
  } else if (page && page.scope.type === "NONE") {
    list = <BlockMessage icon={Users} title={t("states.noScopeTitle")} text={t("states.noScopeText")} />;
  } else if (page && page.counts.total === 0 && !search) {
    list = <BlockMessage icon={Users} title={t("states.emptyTitle", { where })} text={t("states.emptyText")} />;
  } else if (groups.length === 0) {
    list = (
      <BlockMessage
        icon={SearchX}
        title={t("states.noMatchTitle")}
        text={t("states.noMatchText")}
        action={
          <Button type="button" variant="outline" onClick={clearAll} className="min-h-10 sm:min-h-9">
            {t("states.clearAll")}
          </Button>
        }
      />
    );
  } else {
    list = (
      <div className="flex flex-col gap-6" aria-busy={loading || undefined}>
        {groups.map((group) => (
          <CertificationSituationGroup
            key={group.situation}
            group={group}
            expanded={expanded(group.situation)}
            foldable={group.situation === "cerrado" && figure !== "certified"}
            onToggle={() => setClosedOpen((open) => !open)}
            withField={many && fieldId === null}
            selectedId={selectedId}
            onOpen={(row) => setSelectedId(row.enrollment_id)}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <CertificationHeader
        name={certification.name}
        version={certification.version}
        modulesCount={certification.modules_count}
        requirementsCount={certification.requirements_count}
        active={unsearched ? { count: activeCount(unsearched), where } : null}
        queue={canReview ? { count: unsearched ? unsearched.by_situation.revision : null } : null}
        canConfigure={canConfigure}
        {...(breadcrumbs ? { breadcrumbs } : {})}
        actions={
          <Button asChild variant="outline" className="min-h-10 sm:min-h-9">
            <Link href={`/dashboard/certifications/${certificationId}/program`}>
              <BookOpen aria-hidden />
              {t("links.program")}
            </Link>
          </Button>
        }
      />

      {certification.version === null ? <InlineNotice tone="info">{t("noVersion")}</InlineNotice> : null}

      {showFigures ? (
        <CertificationFigures
          counts={counts}
          late={late}
          active={figure}
          onToggle={toggleFigure}
          canReview={canReview}
          loading={!page}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {many ? (
          <Select
            value={fieldId === null ? "all" : String(fieldId)}
            onValueChange={(value) => setFieldId(value === "all" ? null : Number(value))}
          >
            <SelectTrigger aria-label={t("controls.fieldLabel")} className="w-full md:w-60 max-md:h-11">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("controls.fieldAll")}</SelectItem>
              {fields.map((field) => (
                <SelectItem key={field.local_field_id} value={String(field.local_field_id)}>
                  {field.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <div className="relative w-full md:w-72">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("controls.searchPlaceholder")}
            aria-label={t("controls.searchLabel")}
            autoComplete="off"
            className="pl-8 max-md:h-11"
          />
        </div>
        {activeFigureLabel && figure ? (
          <span className="inline-flex flex-wrap items-center gap-2 text-muted-foreground text-sm" data-testid="cert-active-filter">
            <span>{t.rich("controls.activeFilter", { label: activeFigureLabel, b })}</span>
            <Button
              type="button"
              variant="link"
              className="h-auto min-h-10 p-0 sm:min-h-6"
              onClick={() => setFigure(null)}
            >
              {t("controls.clearFilter")}
            </Button>
          </span>
        ) : null}
      </div>

      {failure && page && lastGood ? <StaleDataNotice at={lastGood.at} onRetry={reload} /> : null}

      {list}

      {page && groups.length > 0 ? (
        <p className="flex items-start gap-2 text-muted-foreground text-sm">
          <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span>{t("states.quiet")}</span>
        </p>
      ) : null}

      <CertificationPersonSheet
        row={selectedRow}
        certificationId={certificationId}
        certificationName={certification.name}
        open={selectedRow !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        navigation={navigation}
        canReview={canReview}
        canWithdraw={canWithdraw}
        withField={many}
        onWithdraw={(row) => setWithdrawTarget(row)}
        navDisabled={withdrawTarget !== null}
      />

      <ReasonDialog
        open={withdrawTarget !== null}
        onOpenChange={(open) => {
          if (!open) setWithdrawTarget(null);
        }}
        title={withdrawTarget ? t("withdraw.title", { name: enrollmentFullName(withdrawTarget) }) : ""}
        description={
          withdrawTarget
            ? t("withdraw.description", {
                certification: certification.name,
                approved: withdrawTarget.summary.approved,
                total: withdrawTarget.summary.total,
              })
            : undefined
        }
        label={t("withdraw.reasonLabel")}
        placeholder={t("withdraw.reasonPlaceholder")}
        min={WITHDRAW_REASON_MIN}
        max={WITHDRAW_REASON_MAX}
        confirmLabel={t("withdraw.confirm")}
        tone="destructive"
        pending={withdrawing}
        onConfirm={confirmWithdraw}
      />
    </div>
  );
}
