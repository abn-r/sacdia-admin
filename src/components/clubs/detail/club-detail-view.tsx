"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { MapPin, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DetailHeader } from "@/components/shared/detail-header";
import { ExceptionStatus } from "@/components/shared/exception-status";
import { UrlTabs, useUrlTab } from "@/components/shared/url-tabs";
import { ClubActivationDialog } from "@/components/clubs/detail/club-activation-action";
import { clubLocationName } from "@/components/clubs/detail/location";
import { GeneralTab } from "@/components/clubs/detail/general-tab";
import { HistoryTab } from "@/components/clubs/detail/history-tab";
import { ReportsTab } from "@/components/clubs/detail/reports-tab";
import { SectionsTab } from "@/components/clubs/detail/sections-tab";
import type { AnnualReport, QuarterlyReport } from "@/lib/api/reports";
import type { ClubDelivery } from "@/lib/api/reports-delivery";
import type { CalendarYear } from "@/lib/clubs/report-calendar";
import { sectionLogoSrc, summarizeClubFacts } from "@/lib/clubs/detail-members";
import {
  resolveClubDetailTab,
  visibleClubDetailTabs,
  type ClubDetailTabKey,
} from "@/lib/clubs/detail-tabs";
import type { ClubDetailPayload } from "@/lib/clubs/types";

export interface ClubDetailYearLabels {
  /** "2026": the ecclesiastical year in force; null when it cannot be resolved. */
  current: string | null;
  /** "2027": the year the director designation and annual enrollment target. */
  next: string | null;
}

interface ClubDetailViewProps {
  data: ClubDetailPayload;
  annualReports: AnnualReport[];
  quarterlyReports: QuarterlyReport[];
  /** The report list request failed: show an error, not "no reports". */
  annualReportsError?: boolean;
  quarterlyReportsError?: boolean;
  /** Monthly delivery of the club's sections; null when not loaded. */
  monthlyDelivery?: ClubDelivery | null;
  monthlyReportsError?: boolean;
  /** reports-list: a month of the band opens the section's monthly report page. */
  canOpenMonthly?: boolean;
  /**
   * Capability reports.view_club_periodic: coordinators cannot see quarterly /
   * annual reports, so the tab is hidden for them.
   */
  canViewPeriodicReports?: boolean;
  /** The report screens: rows link to the report detail. */
  canOpenReports?: boolean;
  /** reports:download without the report screens: rows download the PDF. */
  canDownloadReports?: boolean;
  /** clubs:update: shows the "Editar" action in the header. */
  canEdit?: boolean;
  /** clubs:delete (super-admin and the local field): deactivate or reactivate. */
  canChangeActive?: boolean;
  /** clubs:revoke_roles: shows "Quitar cargo" in the sections tab. */
  canRevokeRoles?: boolean;
  yearLabels?: ClubDetailYearLabels;
  /** Ecclesiastical years: the reports tab counts quarters from each one's start. */
  reportYears?: CalendarYear[];
  defaultTab?: ClubDetailTabKey;
}

function clubInitials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase());
  return letters.join("") || "?";
}

export function ClubDetailView({
  data,
  annualReports,
  quarterlyReports,
  annualReportsError = false,
  quarterlyReportsError = false,
  monthlyDelivery = null,
  monthlyReportsError = false,
  canOpenMonthly = false,
  canViewPeriodicReports = true,
  canOpenReports = false,
  canDownloadReports = false,
  canEdit = false,
  canChangeActive = false,
  canRevokeRoles,
  yearLabels = { current: null, next: null },
  reportYears = [],
  defaultTab = "sections",
}: ClubDetailViewProps) {
  const t = useTranslations("people.clubDetail");
  const tDetail = useTranslations("clubs.detail");
  const tList = useTranslations("clubs.pages.list");
  const tActivation = useTranslations("people.clubDetail.activation");
  const [activationOpen, setActivationOpen] = useState(false);

  const requested = resolveClubDetailTab(useUrlTab("tab", defaultTab));
  const visibleTabs = visibleClubDetailTabs(canViewPeriodicReports, data.sectionsLimited);
  const activeTab = visibleTabs.includes(requested) ? requested : "sections";

  const clubName = data.club.name ?? tDetail("fallbackTitle");
  const isActive = data.club.active !== false;
  const place = [
    clubLocationName(data.club.local_field, data.club.local_fields),
    clubLocationName(data.club.district, data.club.districts),
    clubLocationName(data.club.church, data.club.churches),
  ]
    .filter(Boolean)
    .join(" · ");

  const summary = summarizeClubFacts(data.sectionMemberGroups);

  const tabLabels: Record<ClubDetailTabKey, string> = {
    sections: t("tabs.sectionsAndMembers"),
    general: t("tabs.clubData"),
    reports: t("tabs.reports"),
    history: t("tabs.history"),
  };

  const counts: Partial<Record<ClubDetailTabKey, number>> = {
    sections: summary.members,
  };

  return (
    <div className="space-y-5">
      <DetailHeader
        breadcrumbs={[{ label: tList("title"), href: "/dashboard/clubs" }, { label: clubName }]}
        media={
          <span
            aria-hidden="true"
            className="grid size-14 place-items-center bg-primary-soft font-semibold text-lg text-primary-soft-foreground"
          >
            {clubInitials(clubName)}
          </span>
        }
        title={clubName}
        subtitle={
          place || !isActive ? (
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
              {place ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                  {place}
                </span>
              ) : null}
              {isActive ? null : (
                <ExceptionStatus<"active" | "inactive">
                  value="inactive"
                  normal={["active"]}
                  labels={{ active: t("status.active"), inactive: t("status.inactive") }}
                  intents={{ inactive: "neutral" }}
                />
              )}
            </span>
          ) : undefined
        }
        actions={
          canEdit || canChangeActive ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label={t("moreActions")}>
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canEdit ? (
                  <DropdownMenuItem asChild>
                    <Link prefetch={false} href={`/dashboard/clubs/${data.clubId}/edit`}>
                      {t("editClub")}
                    </Link>
                  </DropdownMenuItem>
                ) : null}
                {canChangeActive ? (
                  <DropdownMenuItem
                    variant={isActive ? "destructive" : "default"}
                    onSelect={() => setActivationOpen(true)}
                  >
                    {tActivation(isActive ? "deactivateMenu" : "reactivateMenu")}
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : undefined
        }
      />

      {canChangeActive ? (
        <ClubActivationDialog
          clubId={data.clubId}
          clubName={clubName}
          active={isActive}
          open={activationOpen}
          onOpenChange={setActivationOpen}
        />
      ) : null}

      <UrlTabs
        ariaLabel={t("tabsLabel")}
        defaultValue="sections"
        tabs={visibleTabs.map((tab) => ({
          value: tab,
          label: tabLabels[tab],
          ...(counts[tab] !== undefined ? { count: counts[tab] } : {}),
        }))}
      />

      <div className="min-w-0">
        {activeTab === "general" ? <GeneralTab data={data} nextYear={yearLabels.next} canEdit={canEdit} /> : null}
        {activeTab === "sections" ? <SectionsTab data={data} yearLabels={yearLabels} canRevokeRoles={canRevokeRoles} /> : null}
        {activeTab === "reports" && canViewPeriodicReports ? (
          <ReportsTab
            years={reportYears}
            annualReports={annualReports}
            quarterlyReports={quarterlyReports}
            annualReportsError={annualReportsError}
            quarterlyReportsError={quarterlyReportsError}
            canOpenReports={canOpenReports}
            canDownloadReports={canDownloadReports}
            clubId={data.clubId}
            registeredAt={data.club.created_at ?? null}
            monthlyDelivery={monthlyDelivery}
            monthlyReportsError={monthlyReportsError}
            canOpenMonthly={canOpenMonthly}
            sections={data.sectionMemberGroups.map((group) => ({
              sectionId: group.sectionId,
              name: group.sectionName,
              logoSrc: sectionLogoSrc(group),
            }))}
          />
        ) : null}
        {activeTab === "history" && !data.sectionsLimited ? (
          <HistoryTab clubId={data.clubId} sections={data.sectionMemberGroups} />
        ) : null}
      </div>
    </div>
  );
}
