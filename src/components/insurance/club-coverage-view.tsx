"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Info, Receipt, Search, SearchX, Users } from "lucide-react";

import { ClubSectionsLogos } from "@/components/finances/club-sections-logos";
import { CoverageClubRail } from "@/components/insurance/coverage-club-rail";
import {
  CoveragePersonSheet,
  type PersonSectionContext,
} from "@/components/insurance/coverage-person";
import { CoverageSectionGroup } from "@/components/insurance/coverage-section-group";
import { InsuranceFigures } from "@/components/insurance/insurance-figures";
import { INSURANCE_CONFIG_HREF } from "@/components/insurance/insurance-field-price-table";
import { InsuranceYearLine } from "@/components/insurance/insurance-year-line";
import { PAYMENT_ORDERS_HREF } from "@/components/insurance/coverage-view";
import { EmptyState } from "@/components/shared/empty-state";
import { InlineNotice } from "@/components/shared/inline-notice";
import { PageHeader } from "@/components/shared/page-header";
import { Segmented } from "@/components/shared/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  ClubInsuranceOverview,
  InsuranceCoverageViewer,
  InsurancePerson,
} from "@/lib/api/insurance-coverage";
import { unitCostNumber } from "@/lib/insurance/config";
import {
  INSURANCE_COVERAGE_HREF,
  PERSON_FILTERS,
  countByFilter,
  configHrefFor,
  filterPeople,
  figuresOf,
  isGroupOpen,
  type PersonFilter,
} from "@/lib/insurance/coverage";

type Selected = { person: InsurancePerson; sectionId: number };

function findPerson(overview: ClubInsuranceOverview, userId: string | null): Selected | null {
  if (!userId) return null;
  for (const section of overview.sections) {
    const person = section.people.find((p) => p.user_id === userId);
    if (person) return { person, sectionId: section.club_section_id };
  }
  return null;
}

/** Keeps `?person=` in step with the sheet without asking the server again. */
function syncPerson(userId: string | null) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  if (userId) params.set("person", userId);
  else params.delete("person");
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

/** Seguros of one club: its sections with their people, and the club's free insurances. Read only. */
export function ClubCoverageView({
  overview,
  viewer,
  canReviewOrders,
  initialPersonId = null,
}: {
  overview: ClubInsuranceOverview;
  /** B1's viewer, only fetched when some section has no price; decides the Configuración link. */
  viewer: Pick<
    InsuranceCoverageViewer,
    "can_configure" | "config_local_field_id" | "can_choose_config_field"
  > | null;
  canReviewOrders: boolean;
  /** `?person=` of the URL. */
  initialPersonId?: string | null;
}) {
  const t = useTranslations("insurance_coverage");
  const { club, year } = overview;

  const [deepLink] = useState(() => findPerson(overview, initialPersonId));
  const [selected, setSelected] = useState<Selected | null>(deepLink);
  const [filter, setFilter] = useState<PersonFilter>("all");
  const [query, setQuery] = useState("");
  const [choices, setChoices] = useState<Record<number, boolean>>(() =>
    deepLink ? { [deepLink.sectionId]: true } : {},
  );
  const searchInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!deepLink) return;
    const node = document.getElementById(`coverage-section-${deepLink.sectionId}`);
    if (node && typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ block: "start" });
    }
  }, [deepLink]);

  const allPeople = overview.sections.flatMap((section) => section.people);
  const filtering = filter !== "all" || query.trim().length > 0;
  const configHref = viewer
    ? configHrefFor(viewer, club.local_field.local_field_id, INSURANCE_CONFIG_HREF)
    : null;

  const header = (
    <PageHeader
      breadcrumbs={[
        { label: t("page.crumbCoverage"), href: INSURANCE_COVERAGE_HREF },
        { label: club.name },
      ]}
      title={club.name}
      titleTrailing={
        overview.sections.length > 0 ? (
          <ClubSectionsLogos sections={overview.sections} size={22} fixedSlots={false} />
        ) : undefined
      }
      description={[club.local_field.name, club.church_name].filter(Boolean).join(" · ")}
      {...(canReviewOrders
        ? {
            actions: (
              <Button asChild variant="outline">
                <Link href={PAYMENT_ORDERS_HREF}>
                  <Receipt aria-hidden />
                  {t("page.reviewPayments")}
                </Link>
              </Button>
            ),
          }
        : {})}
    />
  );

  if (!year) {
    return (
      <div className="space-y-6">
        {header}
        <InlineNotice>
          <p className="font-medium">{t("noYear.title")}</p>
          <p className="text-muted-foreground">{t("noYear.text")}</p>
        </InlineNotice>
      </div>
    );
  }

  const figures = figuresOf(overview.counts);
  const yearPrices = overview.sections.map((section) => ({
    unit: unitCostNumber(section.cycle?.unit_cost ?? null),
    deadline: section.cycle?.purchase_deadline ?? null,
  }));

  const clearFilters = () => {
    setFilter("all");
    setQuery("");
    searchInput.current?.focus();
  };

  const sectionOf = (sectionId: number) =>
    overview.sections.find((s) => s.club_section_id === sectionId) ?? null;
  const freeIn = (sectionId: number) =>
    overview.free_coverages.filter((item) => item.club_section_id === sectionId).length;

  const selectedSection = selected ? sectionOf(selected.sectionId) : null;
  const sheetContext: PersonSectionContext | null =
    selected && selectedSection
      ? {
          clubName: club.name,
          fieldName: club.local_field.name,
          sectionName: selectedSection.club_type_name,
          yearLabel: year.label,
          hasPrice: selectedSection.cycle !== null,
          freeInSection: freeIn(selectedSection.club_section_id),
        }
      : null;

  const groups = overview.sections.map((section) => ({
    section,
    people: filterPeople(section.people, { status: filter, query }),
  }));
  const matches = groups.reduce((sum, group) => sum + group.people.length, 0);

  let content: React.ReactNode;
  if (allPeople.length === 0) {
    content = (
      <EmptyState
        icon={Users}
        title={t("club.noPeopleTitle", { club: club.name, year: year.label })}
        description={t("club.noPeopleText")}
      />
    );
  } else if (filtering && matches === 0) {
    content = (
      <EmptyState
        icon={SearchX}
        variant="no-results"
        title={
          query.trim()
            ? t("club.nothingNameTitle", { club: club.name })
            : t("club.nothingStatusTitle")
        }
        {...(query.trim() ? { description: t("club.nothingNameText") } : {})}
      >
        <Button type="button" variant="outline" onClick={clearFilters}>
          {t("club.clearFilters")}
        </Button>
      </EmptyState>
    );
  } else {
    content = (
      <div className="space-y-3">
        {groups.map(({ section, people }) => {
          if (filtering && people.length === 0) return null;
          const f = figuresOf(section.counts);
          const open = isGroupOpen({
            filtering,
            matches: people.length,
            choice: choices[section.club_section_id],
            pending: f.uninsured + f.process,
            hasPrice: section.cycle !== null,
          });
          return (
            <CoverageSectionGroup
              key={section.club_section_id}
              section={section}
              people={people}
              clubName={club.name}
              fieldName={club.local_field.name}
              yearLabel={year.label}
              filtering={filtering}
              open={open}
              onToggle={() =>
                setChoices((current) => ({ ...current, [section.club_section_id]: !open }))
              }
              onOpenPerson={(person) => {
                setSelected({ person, sectionId: section.club_section_id });
                syncPerson(person.user_id);
              }}
              configHref={configHref}
            />
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      <div className="space-y-4">
        <InsuranceYearLine year={year} prices={yearPrices} by="type" />
        <InsuranceFigures
          counts={overview.counts}
          label={t("figures.labelClub", { club: club.name })}
          coveredSub={t("figures.coveredSubClub", { pct: figures.pct })}
          nobody={t("figures.nobodyClub")}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-4">
          {allPeople.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Segmented<PersonFilter>
                // Four counted labels do not fit a phone: wrap instead of clipping the last one.
                className="max-md:flex max-md:w-full max-md:flex-wrap"
                label={t("club.filters")}
                value={filter}
                onChange={setFilter}
                options={PERSON_FILTERS.map((value) => ({
                  value,
                  label: `${t(`club.filter.${value}`)} ${countByFilter(allPeople, value)}`,
                }))}
              />
              <div className="relative w-full md:ml-auto md:w-64">
                <Search
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  ref={searchInput}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("club.search")}
                  aria-label={t("club.searchLabel", { club: club.name })}
                  autoComplete="off"
                  className="pl-8 max-md:h-11"
                />
              </div>
            </div>
          ) : null}
          {content}
        </div>
        <aside>
          <CoverageClubRail overview={overview} />
        </aside>
      </div>

      <p className="flex items-start gap-1.5 text-muted-foreground text-xs">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        <span>{t("footClub")}</span>
      </p>

      <CoveragePersonSheet
        person={selected?.person ?? null}
        context={sheetContext}
        canReviewOrders={canReviewOrders}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            syncPerson(null);
          }
        }}
      />
    </div>
  );
}
