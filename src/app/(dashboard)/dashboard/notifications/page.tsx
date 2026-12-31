import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { PageHeader } from "@/components/shared/page-header";
import { TerritoryUnconfigured } from "@/components/shared/territory-unconfigured";
import { UrlTabs } from "@/components/shared/url-tabs";
import { NoticesView } from "@/components/notifications/notices-view";
import { SendsSummary } from "@/components/notifications/sends-summary";
import { SendsView } from "@/components/notifications/sends-view";
import { getApiErrorCode } from "@/lib/api/action-error";
import { errorStateFromError, type ErrorStateFromError } from "@/lib/api/error-state";
import {
  getNotificationCategories,
  getNotificationSends,
  getNotificationSendsSummary,
  type NotificationCategoryRow,
  type NotificationSendsResponse,
  type NotificationSendsSummary,
} from "@/lib/api/notifications";
import { requireAdminUser } from "@/lib/auth/session";
import { canComposeAny } from "@/lib/notifications/compose";
import { dayKeyOf } from "@/lib/notifications/display";
import { actorName, notificationsAccess, viewerPlace } from "@/lib/notifications/page-data";
import { parseNotificationTab, parseSendsFilters, toSendsQuery } from "@/lib/notifications/sends-view";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const SCOPE_MISSING = "ADMIN_USER_SCOPE_MISSING";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notifications.page");
  return { title: t("title") };
}

/**
 * Notificaciones (contract §5.3): «Envíos» (manual sends and the day's
 * automatic notices) and «Avisos automáticos» (category switches). Both tabs
 * are server-rendered; sheets and filters live in the URL.
 */
export default async function NotificationsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireAdminUser();
  const t = await getTranslations("notifications.page");
  const access = notificationsAccess(user);

  if (!access.sent && !access.notices) {
    return <PageAccessForbidden title={t("title")} />;
  }

  const raw = await searchParams;
  const requested = parseNotificationTab(typeof raw.tab === "string" ? raw.tab : undefined);
  const tab = requested === "notices" && access.notices ? "notices" : access.sent ? "sent" : "notices";
  const canCompose = canComposeAny(access.compose);
  const place = viewerPlace(user);

  const tabs = [
    ...(access.sent ? [{ value: "sent", label: t("tabSent"), href: "/dashboard/notifications" }] : []),
    ...(access.notices
      ? [{ value: "notices", label: t("tabNotices"), href: "/dashboard/notifications?tab=notices" }]
      : []),
  ];

  const header = (context: string | null) => (
    <PageHeader
      title={t("title")}
      description={context ?? t("description")}
      actions={
        canCompose ? (
          <Button asChild>
            <Link href="/dashboard/notifications/new">
              <Plus aria-hidden />
              {t("new")}
            </Link>
          </Button>
        ) : undefined
      }
    />
  );

  const tabBar =
    tabs.length > 1 ? (
      <Suspense fallback={<Skeleton className="h-9 w-64" />}>
        <UrlTabs tabs={tabs} value={tab} defaultValue="sent" ariaLabel={t("tabsLabel")} />
      </Suspense>
    ) : null;

  if (tab === "notices") {
    let categories: NotificationCategoryRow[] | null = null;
    let failure: ErrorStateFromError | null = null;
    try {
      categories = await getNotificationCategories();
    } catch (error) {
      if (getApiErrorCode(error) === SCOPE_MISSING) return <Unconfigured title={t("title")} />;
      failure = errorStateFromError(error);
    }
    const context = place.isSystem
      ? t("contextNoticesSystem")
      : t("contextNotices", { place: place.name ?? t("yourTerritory") });
    return (
      <div className="space-y-6">
        {header(context)}
        {tabBar}
        <NoticesView
          categories={categories}
          failure={failure}
          canEdit={access.editNotices}
          actorName={actorName(user)}
        />
      </div>
    );
  }

  const filters = parseSendsFilters(raw);
  let sends: NotificationSendsResponse | null = null;
  let summary: NotificationSendsSummary | null = null;
  let failure: ErrorStateFromError | null = null;
  const [sendsResult, summaryResult] = await Promise.allSettled([
    getNotificationSends(toSendsQuery(filters)),
    getNotificationSendsSummary(30),
  ]);
  if (sendsResult.status === "fulfilled") sends = sendsResult.value;
  else {
    if (getApiErrorCode(sendsResult.reason) === SCOPE_MISSING) return <Unconfigured title={t("title")} />;
    failure = errorStateFromError(sendsResult.reason);
  }
  if (summaryResult.status === "fulfilled") summary = summaryResult.value;

  const viewer = sends?.viewer ?? null;
  const isSystem = viewer ? viewer.tier === "all" : place.isSystem;
  const placeName = isSystem
    ? t("system")
    : (viewer?.territory.name ?? place.name ?? t("yourTerritory"));
  const context = isSystem ? t("contextSentSystem") : t("contextSent", { place: placeName });

  return (
    <div className="space-y-6">
      {header(context)}
      {tabBar}
      <SendsSummary summary={summary} place={placeName} />
      <SendsView
        initial={sends}
        initialError={failure}
        initialFilters={filters}
        today={dayKeyOf(new Date())}
        place={placeName}
        isSystem={isSystem}
        canCompose={canCompose}
        canConfigureNotices={access.notices}
      />
    </div>
  );
}

async function Unconfigured({ title }: { title: string }) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} />
      <TerritoryUnconfigured />
    </div>
  );
}
