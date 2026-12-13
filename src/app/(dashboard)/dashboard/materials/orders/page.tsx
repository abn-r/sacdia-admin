import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { Clock, Eye, MapPin, RotateCcw } from "lucide-react";
import { QuietNote } from "@/components/materials/quiet-note";
import { ErrorState } from "@/components/shared/error-state";
import { InlineNotice } from "@/components/shared/inline-notice";
import { PageHeader } from "@/components/shared/page-header";
import { UrlTabs } from "@/components/shared/url-tabs";
import { errorStateFromError } from "@/lib/api/error-state";
import { getOrderCounts, listOrdersV2 } from "@/lib/api/materials";
import { extractRoles } from "@/lib/auth/roles";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { isScopeMissing } from "@/lib/materials/errors";
import { ordersListQuery, parseOrdersListParams, type OrdersTab } from "@/lib/materials/order-state";
import { clubOptions, fieldsWithoutAccount, queueFinding, renderNow } from "@/lib/materials/queue";
import { materialsCollectionHref } from "@/lib/materials/routes";
import type { MaterialOrderCounts, OrdenSummaryV2 } from "@/lib/types/materials";
import { OrdersListView } from "./_components/orders-list-view";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Rows read to name the clubs of a tab and the field furthest behind (O1 caps pages at 100). */
const SOURCE_PAGE_SIZE = 100;

const WARN_TEXT = "font-medium text-warning-foreground dark:text-warning";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("materials.orders");
  return { title: t("metaTitle") };
}

function settledValue<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === "fulfilled" ? result.value : null;
}

export default async function MaterialOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "materials-inbox")) redirect("/dashboard");

  const t = await getTranslations("materials.orders");
  const state = parseOrdersListParams(await searchParams);
  const field = state.field ?? undefined;
  const now = renderNow();

  const sourceQuery = (queue: OrdersTab) => ({
    queue,
    ...(field !== undefined ? { local_field_id: field } : {}),
    page: 1,
    pageSize: SOURCE_PAGE_SIZE,
  });

  const [countsResult, listResult, todoResult, tabResult] = await Promise.allSettled([
    getOrderCounts(field !== undefined ? { localFieldId: field } : {}),
    listOrdersV2(ordersListQuery(state)),
    listOrdersV2(sourceQuery("todo")),
    state.tab === "todo" ? Promise.resolve(null) : listOrdersV2(sourceQuery(state.tab)),
  ]);

  // An admin account without a territory: the API refuses every scoped read.
  const scopeFailure = [countsResult, listResult].find(
    (r) => r.status === "rejected" && isScopeMissing(r.reason),
  );
  if (scopeFailure) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <ErrorState kind="forbidden" icon={MapPin} title={t("scope.title")} description={t("scope.description")} />
      </div>
    );
  }

  // Who operates comes from the API (O2), never from the bare permission.
  const counts = settledValue(countsResult);
  if (!counts) {
    const failure = errorStateFromError((countsResult as PromiseRejectedResult).reason);
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("finding.error")} />
        <ErrorState
          kind={failure.kind}
          {...(failure.detail ? { detail: failure.detail } : {})}
          title={t("finding.error")}
          retry
        />
      </div>
    );
  }

  const mode = counts.viewer.mode;
  const operate = mode === "operate";
  const list = settledValue(listResult);
  const todoRows: OrdenSummaryV2[] = settledValue(todoResult)?.data ?? [];
  const tabRows: OrdenSummaryV2[] = state.tab === "todo" ? todoRows : (settledValue(tabResult)?.data ?? []);
  const listRows = list?.data ?? [];
  const selectedClub =
    state.club !== null ? (listRows.find((r) => r.club.club_id === state.club)?.club ?? null) : null;

  const roles = extractRoles(user);
  const administration = roles.includes("admin") || roles.includes("assistant-admin");
  const anchor =
    !operate && administration && (counts.viewer.scope.level === "union" || counts.viewer.scope.level === "division")
      ? ` ${t("notes.anchor", { level: counts.viewer.scope.level })}`
      : "";
  const bold = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

  const readOnlyNote =
    !operate && state.tab === "todo" ? (
      <QuietNote icon={Eye}>
        {t.rich("notes.readOnly", { b: bold })}
        {anchor}
      </QuietNote>
    ) : null;

  let tabNote: ReactNode = null;
  if (state.tab === "waiting") tabNote = <QuietNote icon={Clock}>{t("notes.waiting")}</QuietNote>;
  if (state.tab === "refunds") {
    tabNote = operate ? (
      <QuietNote icon={RotateCcw}>{t("notes.refundsOperate")}</QuietNote>
    ) : (
      <QuietNote icon={Eye}>
        {t.rich("notes.refundsSupervise", { b: bold })}
        {anchor}
      </QuietNote>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={<Finding counts={counts} todoRows={todoRows} now={now} />} />

      <AccountNotice counts={counts} fieldFilter={state.field} />

      <div className="space-y-5">
        <UrlTabs
          ariaLabel={t("tabs.label")}
          defaultValue="todo"
          tabs={[
            { value: "todo", label: operate ? t("tabs.todoOperate") : t("tabs.todoSupervise"), count: counts.todo.total },
            { value: "waiting", label: t("tabs.waiting"), count: counts.waiting },
            { value: "refunds", label: t("tabs.refunds"), count: counts.refunds },
            { value: "closed", label: t("tabs.closed") },
          ]}
        />

        <OrdersListView
          state={state}
          mode={mode}
          multiField={counts.viewer.multi_field}
          fields={counts.viewer.fields}
          todoCounts={counts.todo}
          rows={listRows}
          total={list?.total ?? 0}
          loadFailure={list ? null : errorStateFromError((listResult as PromiseRejectedResult).reason)}
          clubs={clubOptions(tabRows, selectedClub)}
          readOnlyNote={readOnlyNote}
          tabNote={tabNote}
          now={now}
        />
      </div>
    </div>
  );
}

/** «9 pedidos te tocan · 2 atrasados · el más antiguo lleva 8 días por revisar». */
async function Finding({
  counts,
  todoRows,
  now,
}: {
  counts: MaterialOrderCounts;
  todoRows: OrdenSummaryV2[];
  now: number;
}) {
  const t = await getTranslations("materials.orders.finding");
  const f = queueFinding(counts, todoRows, now);
  const parts: ReactNode[] = [];

  if (f.kind === "noneOperate" || f.kind === "noneSupervise") {
    return (
      <span>
        <b className="font-semibold text-foreground">{f.kind === "noneOperate" ? t("noneOperate") : t("noneSupervise")}</b>
        {f.waiting > 0 ? ` ${t("waitingClub", { count: f.waiting })}` : null}
      </span>
    );
  }

  if (f.kind === "operate") {
    parts.push(
      <b key="total" className="font-semibold text-foreground">
        {t("operate", { count: f.total })}
      </b>,
    );
    if (f.late > 0) parts.push(<span key="late" className={WARN_TEXT}>{t("late", { count: f.late })}</span>);
    if (f.oldestDays !== null && f.oldestStep) {
      parts.push(<span key="oldest">{t("oldestOperate", { days: f.oldestDays, step: t(`steps.${f.oldestStep}`) })}</span>);
    }
  } else {
    parts.push(
      <b key="total" className="font-semibold text-foreground">
        {f.fields > 1 || !f.fieldName
          ? t("superviseMany", { count: f.total, fields: f.fields })
          : t("superviseOne", { count: f.total, field: f.fieldName })}
      </b>,
    );
    if (f.late > 0) parts.push(<span key="late" className={WARN_TEXT}>{t("late", { count: f.late })}</span>);
    if (f.oldest) {
      parts.push(
        <span key="oldest">
          {t("oldestSupervise", {
            field: f.oldest.fieldName,
            days: f.oldest.days,
            folio: f.oldest.folio,
            step: t(`steps.${f.oldest.step}`),
          })}
        </span>,
      );
    }
  }

  return (
    <span>
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 ? " · " : null}
          {part}
        </span>
      ))}
    </span>
  );
}

/** D9: a field without a usable collection account cannot approve orders. Said once, above the tabs. */
async function AccountNotice({ counts, fieldFilter }: { counts: MaterialOrderCounts; fieldFilter: number | null }) {
  const t = await getTranslations("materials.orders.account");
  const missing = fieldsWithoutAccount(counts, fieldFilter);
  if (missing.length === 0) return null;

  const href = materialsCollectionHref(missing.length === 1 ? missing[0]!.local_field_id : null);
  const link = (label: string) => (
    <Link href={href} className="font-medium text-primary underline-offset-4 hover:underline">
      {label}
    </Link>
  );

  const operate = counts.viewer.mode === "operate";
  // «Tu campo…» is the operator's wording; a supervisor of a single field reads the named variant.
  if (!counts.viewer.multi_field && operate) {
    return (
      <InlineNotice>
        <b className="font-semibold">{t("single")}</b> {t("singleText")} {link(t("register"))}
      </InlineNotice>
    );
  }
  const format = await getFormatter();
  const names = format.list(
    missing.map((f) => f.name),
    { type: "conjunction" },
  );
  return (
    <InlineNotice>
      <b className="font-semibold">
        {missing.length > 3 ? t("manyCount", { count: missing.length }) : t("many", { names, count: missing.length })}
      </b>{" "}
      {operate ? t("operateText") : t("superviseText", { count: missing.length })}{" "}
      {link(operate ? t("register") : t("view"))}
    </InlineNotice>
  );
}
