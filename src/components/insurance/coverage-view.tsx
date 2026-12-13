"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import {
  Building2,
  CheckCircle2,
  Info,
  Receipt,
  Search,
  SearchX,
  Settings2,
} from "lucide-react";

import {
  CoveragePeopleGroup,
  usePeopleSearch,
} from "@/components/insurance/coverage-people-search";
import {
  CoverageClubTable,
  CoverageFieldTable,
} from "@/components/insurance/coverage-table";
import { InsuranceFigures } from "@/components/insurance/insurance-figures";
import { INSURANCE_CONFIG_HREF } from "@/components/insurance/insurance-field-price-table";
import {
  InsuranceYearLine,
  useInsuranceDay,
} from "@/components/insurance/insurance-year-line";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineNotice } from "@/components/shared/inline-notice";
import { PageHeader } from "@/components/shared/page-header";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type {
  InsuranceCoverage,
  InsuranceCoverageField,
} from "@/lib/api/insurance-coverage";
import { daysUntil, unitCostNumber } from "@/lib/insurance/config";
import {
  DEFAULT_COVERAGE_SORT,
  clubRows,
  configHrefFor,
  fieldRows,
  fieldWithoutAnyPrice,
  figuresOf,
  matchClub,
  missingPriceTypes,
  nextCoverageSort,
  sortCoverageRows,
  totalsOf,
  type CoverageSort,
  type CoverageSortKey,
} from "@/lib/insurance/coverage";

export const PAYMENT_ORDERS_HREF = "/dashboard/payment-orders";

export type CoverageGrouping = "club" | "field";

type CoverageViewProps = {
  coverage: InsuranceCoverage;
  /** `?local_field_id=` of the URL, already parsed. */
  initialFieldId?: number | null;
  /** `?view=field` of the URL. */
  initialView?: CoverageGrouping;
  /** The actor opens Órdenes de pago (`payment-orders` → `orders`). */
  canReviewOrders: boolean;
};

const b = (chunks: ReactNode) => <b className="font-semibold">{chunks}</b>;

/** Keeps the field and the grouping in the URL without asking the server again. */
function syncUrl(fieldId: number | null, view: CoverageGrouping) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  if (fieldId === null) params.delete("local_field_id");
  else params.set("local_field_id", String(fieldId));
  if (view === "field") params.set("view", "field");
  else params.delete("view");
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

/** «Cobertura del seguro»: the territory the actor sees, club by club. Read only. */
export function CoverageView({
  coverage,
  initialFieldId = null,
  initialView = "club",
  canReviewOrders,
}: CoverageViewProps) {
  const t = useTranslations("insurance_coverage");
  const format = useFormatter();
  const day = useInsuranceDay();

  const fields = coverage.local_fields;
  const many = fields.length > 1;
  const [fieldId, setFieldId] = useState<number | null>(
    many && fields.some((f) => f.local_field_id === initialFieldId) ? initialFieldId : null,
  );
  const [view, setView] = useState<CoverageGrouping>(initialView);
  const [pendingOnly, setPendingOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<CoverageSort>(DEFAULT_COVERAGE_SORT);
  const fieldTrigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const people = usePeopleSearch(query, fieldId);

  const picked = fieldId === null ? null : (fields.find((f) => f.local_field_id === fieldId) ?? null);
  const shownFields: InsuranceCoverageField[] = picked ? [picked] : fields;
  const byField = many && picked === null && view === "field";

  const where = picked
    ? picked.name
    : fields.length === 1
      ? fields[0].name
      : t(`where.${coverage.viewer.scope.level === "local_field" ? "territory" : coverage.viewer.scope.level}`);

  const reviewLink = canReviewOrders ? (
    <Button asChild variant="outline">
      <Link href={PAYMENT_ORDERS_HREF}>
        <Receipt aria-hidden />
        {t("page.reviewPayments")}
      </Link>
    </Button>
  ) : null;

  const foot = (
    <p className="flex items-start gap-1.5 text-muted-foreground text-xs">
      <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span>{t("foot")}</span>
    </p>
  );

  if (!coverage.year) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("page.title")} description={where} />
        <InlineNotice>
          <p className="font-medium">{t("noYear.title")}</p>
          <p className="text-muted-foreground">{t("noYear.text")}</p>
        </InlineNotice>
      </div>
    );
  }
  const year = coverage.year;

  const allClubs = clubRows(coverage, picked ? picked.local_field_id : null);
  let rows = allClubs.filter((row) => matchClub(row, query));
  if (pendingOnly) rows = rows.filter((row) => row.pending);
  rows = sortCoverageRows(rows, sort);
  const fRows = sortCoverageRows(
    fieldRows(coverage).filter((row) => !pendingOnly || row.pending),
    sort,
  );

  // Finding: what the territory asks for, in one line.
  const nobody = allClubs.filter((r) => r.figures.total > 0 && r.figures.covered === 0).length;
  const rejected = allClubs.filter((r) => r.figures.proof_rejected > 0).length;
  const finding = (
    <span>
      {t.rich("finding.clubs", { count: allClubs.length, where, b })}
      {nobody > 0 && nobody < allClubs.length ? (
        <>
          {" · "}
          <span className="font-medium text-warning">{t("finding.nobody", { count: nobody })}</span>
        </>
      ) : null}
      {rejected > 0 ? (
        <>
          {" · "}
          <span className="font-medium text-destructive">{t("finding.rejected", { count: rejected })}</span>
        </>
      ) : null}
    </span>
  );

  const counts = picked ? picked.counts : fields.length === 1 ? fields[0].counts : coverage.totals;
  const figures = figuresOf(counts);

  // Fields of the scope without a price for some club type they have.
  const misses = shownFields
    .map((field) => ({ field, types: missingPriceTypes(field), all: fieldWithoutAnyPrice(field) }))
    .filter((miss) => miss.types.length > 0);
  let priceNotice: ReactNode = null;
  if (misses.length > 0 && allClubs.length > 0) {
    const list = (items: string[]) => format.list(items, { type: "conjunction" });
    const text =
      misses.length === shownFields.length && misses.every((miss) => miss.all)
        ? shownFields.length > 1
          ? t.rich("priceNotice.noneMany", { year: year.label, b })
          : t.rich("priceNotice.noneOne", { year: year.label, field: shownFields[0].name, b })
        : t.rich("priceNotice.some", {
            year: year.label,
            list: list(
              misses.map((miss) =>
                miss.all
                  ? miss.field.name
                  : t("priceNotice.fieldTypes", { field: miss.field.name, types: list(miss.types) }),
              ),
            ),
            b,
          });
    const href = configHrefFor(coverage.viewer, misses[0].field.local_field_id, INSURANCE_CONFIG_HREF);
    priceNotice = (
      <InlineNotice
        action={
          href ? (
            <Button asChild variant="outline" size="sm">
              <Link href={href}>
                <Settings2 aria-hidden />
                {t("priceNotice.action")}
              </Link>
            </Button>
          ) : undefined
        }
      >
        <p>{text}</p>
        {href ? null : <p className="mt-1 text-muted-foreground">{t("priceNotice.who")}</p>}
      </InlineNotice>
    );
  }

  // Year situations: everyone covered, or nobody yet.
  let situation: ReactNode = null;
  if (figures.total > 0) {
    if (figures.covered === figures.total) {
      situation = (
        <p className="flex items-start gap-1.5 text-sm text-success">
          <CheckCircle2 aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span>{t("situation.allCovered", { where, year: year.label })}</span>
        </p>
      );
    } else if (figures.covered === 0 && figures.process === 0 && misses.length === 0) {
      const deadline = shownFields[0]?.purchase_deadline ?? null;
      const left = (value: string) => {
        const days = daysUntil(value);
        return days >= 0 ? t("year.left", { count: days }) : t("year.gone");
      };
      situation = (
        <InlineNotice tone="info">
          <p className="font-medium">{t("situation.nobodyTitle", { year: year.label })}</p>
          <p className="text-muted-foreground">
            {deadline
              ? t("situation.nobodyTextDeadline", { date: day(deadline), left: left(deadline) })
              : t("situation.nobodyText")}
          </p>
        </InlineNotice>
      );
    }
  }

  const yearPrices = shownFields.flatMap((field) =>
    field.prices
      .filter((price) => price.clubs_count > 0)
      .map((price) => ({ unit: unitCostNumber(price.unit_cost), deadline: field.purchase_deadline })),
  );

  const changeField = (next: number | null) => {
    setFieldId(next);
    setView("club");
    setSort(DEFAULT_COVERAGE_SORT);
    syncUrl(next, "club");
  };
  const changeView = (next: CoverageGrouping) => {
    setView(next);
    setSort(DEFAULT_COVERAGE_SORT);
    syncUrl(fieldId, next);
  };
  const clearSearch = () => {
    setQuery("");
    searchInput.current?.focus();
  };
  const onSort = (key: CoverageSortKey) => setSort((current) => nextCoverageSort(current, key));
  const showAllButton = (
    <Button type="button" variant="outline" onClick={() => setPendingOnly(false)}>
      {t("empty.showAll")}
    </Button>
  );

  const peopleFound = people.state.status === "done" && people.state.results.length > 0;
  const peopleMaybe = peopleFound || people.state.status === "loading";
  const q = query.trim();

  let table: ReactNode;
  if (allClubs.length === 0) {
    table = (
      <EmptyState
        icon={Building2}
        title={t("empty.noClubsTitle", { where })}
        description={t("empty.noClubsText")}
      />
    );
  } else if (byField) {
    const totals = totalsOf(fRows);
    table =
      fRows.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={t("empty.noPendingFieldsTitle")}
          description={t("empty.noPendingFieldsText")}
        >
          {showAllButton}
        </EmptyState>
      ) : (
        <section aria-label={t("table.labelFields")} className="space-y-2">
          <CoverageFieldTable
            rows={fRows}
            sort={sort}
            onSort={onSort}
            onPick={(id) => {
              changeField(id);
              requestAnimationFrame(() => fieldTrigger.current?.focus());
            }}
          />
          <TableFoot
            left={t("table.footFields", { count: fRows.length })}
            right={t("table.totals", totals)}
          />
        </section>
      );
  } else if (rows.length === 0 && q) {
    table = peopleMaybe ? (
      <p className="flex flex-wrap items-center gap-1.5 text-muted-foreground text-sm">
        <Building2 aria-hidden className="size-3.5 shrink-0" />
        <span>{t("empty.noClubMatch", { query: q })}</span>
        <Button type="button" variant="link" size="sm" className="h-auto px-0" onClick={clearSearch}>
          {t("empty.clearSearch")}
        </Button>
      </p>
    ) : (
      <EmptyState
        icon={SearchX}
        variant="no-results"
        title={t("empty.noMatchTitle", { query: q })}
        description={t("empty.noMatchText")}
      >
        <Button type="button" variant="outline" onClick={clearSearch}>
          {t("empty.clearSearch")}
        </Button>
      </EmptyState>
    );
  } else if (rows.length === 0) {
    table = (
      <EmptyState
        icon={CheckCircle2}
        title={t("empty.noPendingTitle")}
        description={t("empty.noPendingText")}
      >
        {showAllButton}
      </EmptyState>
    );
  } else {
    const totals = totalsOf(rows);
    const countText =
      rows.length === allClubs.length
        ? t("table.footCount", { count: rows.length })
        : t("table.footCountOf", { shown: rows.length, count: allClubs.length });
    const isDefaultSort =
      sort.key === DEFAULT_COVERAGE_SORT.key && sort.dir === DEFAULT_COVERAGE_SORT.dir;
    table = (
      <section aria-label={t("table.labelClubs")} className="space-y-2">
        <CoverageClubTable
          rows={rows}
          showField={many && picked === null}
          sort={sort}
          onSort={onSort}
        />
        <TableFoot
          left={isDefaultSort ? `${countText} · ${t("table.footSort")}` : countText}
          right={t("table.totals", totals)}
        />
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("page.title")}
        description={finding}
        {...(reviewLink ? { actions: reviewLink } : {})}
      />
      <div className="space-y-4">
        <InsuranceYearLine year={year} prices={yearPrices} by={shownFields.length > 1 ? "field" : "type"} />
        {priceNotice}
        <InsuranceFigures
          counts={counts}
          label={t("figures.label", { where })}
          coveredSub={t("figures.coveredSub", { pct: figures.pct, count: allClubs.length })}
          nobody={t("figures.nobody")}
        />
        {situation}
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {many ? (
            <Select
              value={fieldId === null ? "all" : String(fieldId)}
              onValueChange={(value) => changeField(value === "all" ? null : Number(value))}
            >
              <SelectTrigger
                ref={fieldTrigger}
                aria-label={t("controls.field")}
                className="w-full md:w-56 max-md:h-11"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("controls.allFields")}</SelectItem>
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
              ref={searchInput}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("controls.search")}
              aria-label={t("controls.searchLabel", { where })}
              autoComplete="off"
              className="pl-8 max-md:h-11"
            />
          </div>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-input bg-background px-3 font-medium text-sm shadow-2xs dark:bg-input/30 max-md:h-11 max-md:w-full max-md:justify-center">
            <Switch checked={pendingOnly} onCheckedChange={setPendingOnly} />
            {t("controls.pending")}
          </label>
          {many && picked === null ? (
            <Segmented<CoverageGrouping>
              className="md:ml-auto max-md:w-full"
              fill={false}
              label={t("controls.group")}
              value={view}
              onChange={changeView}
              options={[
                { value: "club", label: t("controls.byClub") },
                { value: "field", label: t("controls.byField") },
              ]}
            />
          ) : null}
        </div>

        <CoveragePeopleGroup state={people.state} onRetry={people.retry} />
        {table}
      </div>
      {foot}
    </div>
  );
}

function TableFoot({ left, right }: { left: string; right: string }) {
  return (
    <div className="flex flex-col gap-1 px-1 text-muted-foreground text-xs tabular-nums sm:flex-row sm:justify-between">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  );
}
