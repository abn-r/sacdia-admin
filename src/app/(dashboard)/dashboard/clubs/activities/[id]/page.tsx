import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ActivityDetail } from "@/components/activities/activity-detail";
import type { BoardCapabilities, BoardSection } from "@/components/activities/activity-row-parts";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { ApiError, apiRequest } from "@/lib/api/client";
import { errorStateFromError } from "@/lib/api/error-state";
import { getActivity } from "@/lib/api/activities";
import type { Activity, ActivitySeriesSummary } from "@/lib/api/activities";
import { listClubTypes } from "@/lib/api/catalogs";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { loadClubContextClubs } from "@/lib/club-context/load-clubs";
import { periodLabel } from "@/lib/activities/format";
import { ACTIVITIES_BASE_PATH, normalizeActivity } from "@/lib/activities/helpers";
import { periodOf } from "@/lib/activities/period";
import { visibleSections } from "@/lib/activities/sections";
import { todayKey } from "@/lib/activities/view";

type Params = Promise<{ id: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;
type AnyRecord = Record<string, unknown>;

function toPositiveNumber(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

function extractActivity(payload: unknown): AnyRecord | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as AnyRecord;
  if (root.data && typeof root.data === "object") {
    const nested = root.data as AnyRecord;
    if (nested.activity_id != null || nested.name != null) return nested;
    if (nested.data && typeof nested.data === "object") return nested.data as AnyRecord;
  }
  if (root.activity_id != null || root.name != null) return root;
  return null;
}

function unwrapSeries(payload: unknown): ActivitySeriesSummary | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as AnyRecord;
  const data = root.data && typeof root.data === "object" && !Array.isArray(root.data) ? (root.data as AnyRecord) : root;
  return data.activity_series_id != null ? (data as unknown as ActivitySeriesSummary) : null;
}

/** Sections named from the activity itself when the club is not in the reader's list. */
function sectionsFromActivity(activity: Activity): BoardSection[] {
  return (activity.section_ids ?? [activity.club_section_id]).map((id) => ({
    id,
    name: activity.instances?.find((instance) => instance.section_id === id)?.club_type_name ?? "—",
    logoSrc: null,
  }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = await getTranslations("people.activities.screen");
  const activityId = toPositiveNumber((await params).id);
  let name = "";
  if (activityId) {
    try {
      // Same request as the page: Next memoizes it within the render pass.
      const raw = extractActivity(await getActivity(activityId, { include: "section_attendance" }));
      if (typeof raw?.name === "string") name = raw.name.trim();
    } catch {
      // The page reports the failure; the tab keeps the section title.
    }
  }
  return { title: name || t("activities") };
}

export default async function ActivityDetailPage({ params, searchParams }: { params: Params; searchParams?: Search }) {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "activities")) redirect("/dashboard");
  const t = await getTranslations("people.activities");
  const locale = await getLocale();

  const { id } = await params;
  const activityId = toPositiveNumber(id);
  if (!activityId) notFound();
  const search = searchParams ? await searchParams : {};

  let activity: Activity;
  try {
    // `attendee_profiles` (names of who came) and `section_attendance` come with the detail.
    const raw = extractActivity(await getActivity(activityId, { include: "section_attendance" }));
    if (!raw) notFound();
    activity = normalizeActivity(raw);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) notFound();
    // notFound() above throws a control-flow error that must keep going.
    if (!(error instanceof ApiError) && !(error instanceof TypeError)) throw error;
    const { kind, detail } = errorStateFromError(error);
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[{ label: t("screen.activities"), href: ACTIVITIES_BASE_PATH }]}
          title={t("screen.activities")}
        />
        <ErrorState kind={kind} detail={detail} description={t("detail.errorLoad")} retry />
      </div>
    );
  }

  const capabilities: BoardCapabilities = {
    create: canCapability(user, "activities", "create"),
    update: canCapability(user, "activities", "update"),
    delete: canCapability(user, "activities", "delete"),
    attendance: canCapability(user, "activities", "attendance"),
  };
  const readOnly = !capabilities.create && !capabilities.update && !capabilities.delete && !capabilities.attendance;
  const seriesId = activity.activity_series_id ?? activity.series?.activity_series_id ?? null;

  // The rest is best effort: the page still shows the activity without it.
  const [clubsResult, series] = await Promise.all([
    listClubTypes()
      .catch(() => [])
      .then((clubTypes) => loadClubContextClubs(clubTypes)),
    seriesId ? apiRequest<unknown>(`/activity-series/${seriesId}`).then(unwrapSeries, () => null) : Promise.resolve(null),
  ]);
  const club = clubsResult.ok ? clubsResult.clubs.find((candidate) => candidate.club_id === activity.club_id) : undefined;
  const sections = club ? await visibleSections(club, readOnly) : sectionsFromActivity(activity);

  const today = todayKey();
  const quarter = periodOf("trimestre", activity.activity_date ?? today);
  const tScreen = await getTranslations("people.activities.screen");
  const listHref = `${ACTIVITIES_BASE_PATH}?club=${activity.club_id}`;

  return (
    <ActivityDetail
      activity={activity}
      clubName={club?.name ?? activity.club_name ?? ""}
      sections={sections}
      capabilities={capabilities}
      today={today}
      listHref={listHref}
      quarter={quarter}
      quarterText={periodLabel(quarter, locale, tScreen)}
      series={series}
      startRoll={search.pasar === "1"}
    />
  );
}
