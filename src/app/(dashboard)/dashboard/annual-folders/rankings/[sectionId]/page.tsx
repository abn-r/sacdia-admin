import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Radio } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ClubProgressPage, type ClubSectionsBlock } from "@/components/annual-rankings/club-progress-page";
import { ClubSectionSwitch } from "@/components/annual-rankings/club-section-switch";
import { ClubTypeLogo } from "@/components/annual-rankings/club-type-logo";
import { ProgressScopeCrumbs, type ProgressCrumb } from "@/components/annual-rankings/progress-scope-crumbs";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  loadClubProgress,
  loadProgressCatalogs,
  loadSections,
  resolveYear,
} from "@/lib/annual-rankings/load-progress-page-data";
import { loadRankingConfigPageData } from "@/lib/annual-rankings/load-ranking-config-page-data";
import {
  appliedBudgetForField,
  nodeHrefState,
  progressHref,
  readPositiveInt,
  tierThresholds,
} from "@/lib/annual-rankings/progress-scope";
import { requireAdminUser } from "@/lib/auth/session";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";

type PageProps = {
  params: Promise<{ sectionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("evaluation.progress.annual");
  return { title: t("title") };
}

const clubHref = (sectionId: number, yearId: number) =>
  `/dashboard/annual-folders/rankings/${sectionId}?year_id=${yearId}`;

/** Club page of «Progreso anual»: one section against its budget, live. */
export default async function ClubAnnualProgressPage({ params, searchParams }: PageProps) {
  await requireAdminUser();
  const t = await getTranslations("evaluation.progress.annual");
  const sectionId = readPositiveInt((await params).sectionId);
  if (!sectionId) notFound();

  const catalogs = await loadProgressCatalogs();
  if (!catalogs.ok) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <ErrorState kind={catalogs.error.kind} {...(catalogs.error.detail ? { detail: catalogs.error.detail } : {})} retry />
      </div>
    );
  }
  const year = resolveYear(catalogs.data.years, readPositiveInt((await searchParams).year_id));
  if (!year) notFound();
  const yearId = year.ecclesiastical_year_id;
  const clubTypeNames = Object.fromEntries(catalogs.data.clubTypes.map((type) => [type.club_type_id, type.name]));

  const progress = await loadClubProgress(sectionId, yearId);
  // 404: unknown section or no budget for its field that year; both get the empty state.
  if (!progress.ok && progress.error.kind !== "notFound") {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <ErrorState kind={progress.error.kind} {...(progress.error.detail ? { detail: progress.error.detail } : {})} retry />
      </div>
    );
  }
  const data = progress.ok ? progress.data : null;
  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <ClubProgressPage
          data={null}
          yearName={year.name}
          budgetScopeName={null}
          thresholds={[]}
          sections={{ ok: true, items: [] }}
          clubTypeNames={clubTypeNames}
        />
      </div>
    );
  }

  const [sections, config] = await Promise.all([
    loadSections(yearId, undefined, undefined, undefined, data.club_id, "rank", 1, 10),
    loadRankingConfigPageData(),
  ]);
  const sectionsBlock: ClubSectionsBlock = sections.ok
    ? { ok: true, items: sections.data.items }
    : { ok: false, error: sections.error };

  const territory = data.territory;
  const clubTypeId = data.club_type.club_type_id;
  const clubTypeName = data.club_type.name ?? clubTypeNames[clubTypeId] ?? "";
  const applied = territory
    ? appliedBudgetForField(config.configs, {
        localFieldId: territory.local_field_id,
        unionId: territory.union_id,
        clubTypeId,
        yearId,
      })
    : null;
  const budgetScopeName = applied
    ? applied.source === "union"
      ? (applied.config.union?.name ?? territory?.union_name ?? null)
      : (territory?.local_field_name ?? null)
    : null;

  const fieldHref = territory
    ? progressHref(
        nodeHrefState(
          {
            level: "local_field",
            divisionId: territory.division_id ?? undefined,
            unionId: territory.union_id ?? undefined,
            localFieldId: territory.local_field_id,
          },
          { tab: "clubs", clubTypeId, yearId },
        ),
      )
    : progressHref(nodeHrefState({ level: "all" }, { tab: "clubs", clubTypeId, yearId }));
  const crumbs: ProgressCrumb[] = [
    { key: "progress", label: territory?.local_field_name ?? t("title"), href: fieldHref },
    { key: "club", label: data.club_name },
  ];
  const switchSections = sections.ok
    ? sections.data.items
        .filter((item) => item.club_type_id !== null)
        .map((item) => ({
          sectionId: item.club_section_id,
          label: clubTypeNames[item.club_type_id ?? 0] ?? item.section_name,
          href: clubHref(item.club_section_id, yearId),
        }))
    : [];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <ProgressScopeCrumbs crumbs={crumbs} />
        <PageHeader
          title={data.club_name}
          titleLeading={
            resolveClubTypeLogoSrc({ name: clubTypeName }) ? <ClubTypeLogo name={clubTypeName} height={28} /> : undefined
          }
          description={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>{clubTypeName}</span>
              {territory?.local_field_name ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-3.5" aria-hidden />
                  {territory.local_field_name}
                </span>
              ) : null}
              <span>{t("yearContext", { year: year.name })}</span>
              <span className="inline-flex items-center gap-1.5">
                <Radio className="size-3.5" aria-hidden />
                {t("live")}
              </span>
            </span>
          }
          actions={
            <div className="flex flex-wrap items-center gap-3">
              <ClubSectionSwitch sections={switchSections} current={sectionId} />
              <Button asChild variant="outline" size="sm">
                <Link href={fieldHref}>
                  <ArrowLeft aria-hidden />
                  {territory?.local_field_name
                    ? t("club.backToField", { field: territory.local_field_name })
                    : t("club.back")}
                </Link>
              </Button>
            </div>
          }
        />
      </div>
      <ClubProgressPage
        data={data}
        yearName={year.name}
        budgetScopeName={budgetScopeName}
        thresholds={tierThresholds(config.tiers, data.max_points)}
        sections={sectionsBlock}
        clubTypeNames={clubTypeNames}
      />
    </div>
  );
}
