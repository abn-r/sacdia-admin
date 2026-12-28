import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ClubDetailView } from "@/components/clubs/detail/club-detail-view";
import { listClubAnnualReports, listClubQuarterlyReports } from "@/lib/api/reports";
import { getClubDelivery } from "@/lib/api/reports-delivery";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { listEcclesiasticalYears } from "@/lib/api/catalogs";
import { resolveYearLabel } from "@/lib/clubs/detail-year";
import { resolveClubDetailTab } from "@/lib/clubs/detail-tabs";
import { fetchClubById, loadClubDetail } from "@/lib/clubs/fetch-detail";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ tab?: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { id } = await params;
  const t = await getTranslations("clubs.detail");
  const club = await fetchClubById(Number(id)).catch(() => null);
  return {
    title: club?.name ?? t("fallbackTitle"),
  };
}

export default async function ClubDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const user = await requireAdminUser();
  const { id } = await params;
  const { tab } = await searchParams;
  // "Roles y clases" and "Miembros" now live inside each section.
  if (tab === "roles" || tab === "members") redirect(`/dashboard/clubs/${id}?tab=sections`);

  const canManageRoles = canCapability(user, "clubs", "manage_roles");
  const canCreateSections = canCapability(user, "clubs", "sections.create");
  const canDesignate = canCapability(user, "clubs", "designate_director");
  const canSucceedDirector = canCapability(user, "clubs", "succeed_director");
  const canEdit = canCapability(user, "clubs", "update");
  const canChangeActive = canCapability(user, "clubs", "delete");
  const canRevokeRoles = canCapability(user, "clubs", "revoke_roles");
  const canEnrollAnnualContinuations = canCapability(user, "clubs", "annual_enroll");
  const canToggleSections = canCapability(user, "clubs", "sections.update");
  // The profile page is for user managers (admins, local field, union,
  // division): coordinators and pastors do not get a link they cannot open.
  const canViewProfiles = canCapability(user, "users", "view_detail");
  const detail = await loadClubDetail(id, {
    canManageRoles,
    canCreateSections,
    canDesignateNextDirector: canDesignate,
    canSucceedDirector,
    canEnrollAnnualContinuations,
    canToggleSections,
    canViewProfiles,
  });
  if (!detail) notFound();

  // A failed fetch must not read as "this club has no reports": the tab shows an error instead.
  // Coordinators cannot see quarterly / annual reports (capability
  // reports.view_club_periodic): skip the requests (they would answer 403) and
  // hide the tab. The district pastor sees it but has no report screens, so
  // their rows download the PDF instead of opening the report.
  const canViewPeriodicReports = canCapability(user, "clubs", "reports");
  const canOpenReports =
    canViewScreen(user, "reports-annual") && canViewScreen(user, "reports-quarterly");
  const canDownloadReports = canCapability(user, "clubs", "reports_download");
  // The monthly band opens the monthly report detail with the report list screen.
  const canOpenMonthly = canViewScreen(user, "reports-list");
  const [annualResult, quarterlyResult, monthlyResult] = canViewPeriodicReports
    ? await Promise.allSettled([
        listClubAnnualReports(detail.clubId),
        listClubQuarterlyReports(detail.clubId),
        getClubDelivery(detail.clubId),
      ])
    : [
        { status: "fulfilled" as const, value: [] },
        { status: "fulfilled" as const, value: [] },
        { status: "fulfilled" as const, value: null },
      ];
  if (annualResult.status === "rejected") {
    console.error("[ClubDetailPage] Failed to load annual reports:", annualResult.reason);
  }
  if (quarterlyResult.status === "rejected") {
    console.error("[ClubDetailPage] Failed to load quarterly reports:", quarterlyResult.reason);
  }
  if (monthlyResult.status === "rejected") {
    console.error("[ClubDetailPage] Failed to load the monthly delivery:", monthlyResult.reason);
  }

  // People read years ("2027"), never ids: the director designation and the
  // annual enrollment target the next year, positions the one in force.
  const years = await listEcclesiasticalYears().catch((error) => {
    console.error("[ClubDetailPage] Failed to load ecclesiastical years:", error);
    return [];
  });
  const yearLabels = {
    current: resolveYearLabel(years, detail.currentYearId),
    next: resolveYearLabel(years, detail.nextYearId),
  };

  return (
    <ClubDetailView
      data={detail}
      annualReports={annualResult.status === "fulfilled" ? annualResult.value : []}
      quarterlyReports={quarterlyResult.status === "fulfilled" ? quarterlyResult.value : []}
      annualReportsError={annualResult.status === "rejected"}
      quarterlyReportsError={quarterlyResult.status === "rejected"}
      monthlyDelivery={monthlyResult.status === "fulfilled" ? monthlyResult.value : null}
      monthlyReportsError={monthlyResult.status === "rejected"}
      canOpenMonthly={canOpenMonthly}
      canViewPeriodicReports={canViewPeriodicReports}
      canOpenReports={canOpenReports}
      canDownloadReports={canDownloadReports}
      canEdit={canEdit}
      canChangeActive={canChangeActive}
      canRevokeRoles={canRevokeRoles}
      yearLabels={yearLabels}
      reportYears={years.map((year) => ({
        id: year.ecclesiastical_year_id,
        name: year.name,
        start_date: year.start_date,
        end_date: year.end_date,
      }))}
      defaultTab={resolveClubDetailTab(tab)}
    />
  );
}
