import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Eye, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ActivitiesBoard, type BoardCapabilities } from "@/components/activities/activities-board";
import { BoardData } from "./board-data";
import { ActivitiesBoardStateProvider } from "@/components/activities/activities-board-context";
import { ClubContextBar, ClubPickList } from "@/components/shared/club-context-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { ACTIVITIES_BASE_PATH } from "@/lib/activities/helpers";
import { readBoardView, readPeriod, VIEW_COOKIE, type BoardView } from "@/lib/activities/period";
import { visibleSections } from "@/lib/activities/sections";
import { todayKey } from "@/lib/activities/view";
import { listClubTypes } from "@/lib/api/catalogs";
import { errorStateFromError } from "@/lib/api/error-state";
import type { LocalField } from "@/lib/api/geography";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import {
  canAdminFilterByLocalField,
  listLocalFieldsForTerritory,
  resolveAdminTerritoryScope,
} from "@/lib/auth/territory-scope";
import { loadClubContextClubs } from "@/lib/club-context/load-clubs";
import { CLUB_CONTEXT_COOKIE, resolveClubContext } from "@/lib/club-context/scope";

type SearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("activities.page");
  return { title: t("title") };
}

export default async function ClubActivitiesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "activities")) redirect("/dashboard");

  const t = await getTranslations("activities.page");
  const ts = await getTranslations("people.activities.screen");
  const search = await searchParams;
  const cookieStore = await cookies();
  const territoryScope = resolveAdminTerritoryScope(user);

  const [clubTypes, localFields] = await Promise.all([
    listClubTypes().catch(() => []),
    canAdminFilterByLocalField(territoryScope)
      ? listLocalFieldsForTerritory(user).catch((): LocalField[] => [])
      : Promise.resolve<LocalField[]>([]),
  ]);
  const loaded = await loadClubContextClubs(clubTypes, localFields);

  if (!loaded.ok) {
    const { kind, detail } = errorStateFromError(loaded.error);
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <ErrorState kind={kind} detail={detail} description={t("error_load_clubs")} retry />
      </div>
    );
  }

  const clubs = loaded.clubs;
  if (clubs.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <EmptyState icon={CalendarDays} title={t("empty_no_clubs_title")} description={t("empty_no_clubs_description")} />
      </div>
    );
  }

  const { club, section } = resolveClubContext({
    clubs,
    searchParams: { club: search.club, section: search.section },
    cookie: cookieStore.get(CLUB_CONTEXT_COOKIE)?.value ?? null,
  });
  // Club roles have one club: they go straight to it, with nothing to pick.
  const fixed = clubs.length === 1 && (club?.sections.length ?? 0) <= 1;
  const bar = (
    <ClubContextBar
      clubs={clubs}
      clubId={club?.club_id ?? null}
      sectionId={section?.club_section_id ?? null}
      fixed={fixed}
      allowAllSections
    />
  );

  // No club yet (territory roles): the clubs they can open, never an empty board.
  if (!club) {
    return (
      <div className="space-y-6">
        {bar}
        <PageHeader title={t("title")} description={ts("pickClub")} />
        <ClubPickList clubs={clubs} />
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
  const today = todayKey();
  const period = readPeriod(search.periodo, search.fecha, today);
  const defaultView: BoardView = readBoardView(undefined, cookieStore.get(VIEW_COOKIE)?.value ?? null);
  const initialView = readBoardView(search.vista, defaultView);
  const sections = await visibleSections(club, readOnly);
  const sectionId = section?.club_section_id ?? null;

  const newQuery = new URLSearchParams({ club: String(club.club_id) });
  if (sectionId) newQuery.set("section", String(sectionId));

  const boardProps = {
    clubId: club.club_id,
    clubName: club.name,
    sections,
    sectionId,
    defaultView,
    period,
    today,
    capabilities,
    contextBar: bar,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={ts("subtitle", { club: club.name })}
        actions={
          capabilities.create ? (
            <Button asChild size="sm">
              <Link href={`${ACTIVITIES_BASE_PATH}/new?${newQuery.toString()}`}>
                <Plus className="size-4" aria-hidden />
                {ts("newActivity")}
              </Link>
            </Button>
          ) : readOnly ? (
            <StatusBadge intent="neutral" icon={Eye} label={ts("readOnly")} />
          ) : null
        }
      />
      <ActivitiesBoardStateProvider>
        {/* A new period or club is a new boundary: its skeleton shows while the rows reload. */}
        <Suspense
          key={`${club.club_id}:${period.from}:${period.to}`}
          fallback={<ActivitiesBoard state="loading" {...boardProps} defaultView={initialView} />}
        >
          <BoardData {...boardProps} state="data" />
        </Suspense>
      </ActivitiesBoardStateProvider>
    </div>
  );
}
