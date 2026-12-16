import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { getInvestitureRequestErrorMessage } from "@/components/investiture-requests/investiture-request-errors";
import { RequestDetailClientPage } from "@/components/investiture-requests/request-detail-client-page";
import { ApiError } from "@/lib/api/client";
import { viewerIdOf, viewerKindOf } from "@/components/investiture-requests/viewer-kind";
import {
  getInvestitureRequest,
  type InvestitureRequest,
} from "@/lib/api/investiture-requests";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { getAuthUserDisplayName } from "@/lib/auth/display-name";
import { requireAdminUser } from "@/lib/auth/session";

interface RouteProps {
  params: Promise<{ requestId: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const tq = await getTranslations("queues.investitures.detail");
  return { title: tq("titleFallback") };
}

export default async function InvestitureRequestDetailRoute({ params }: RouteProps) {
  const user = await requireAdminUser();
  const t = await getTranslations("investiture_requests");
  const tq = await getTranslations("queues.investitures.detail");
  const { requestId } = await params;

  let request: InvestitureRequest | null = null;
  let loadError: { status: number | null; message: string } | null = null;

  try {
    request = await getInvestitureRequest(requestId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    loadError = {
      status: error instanceof ApiError ? error.status : null,
      message: getInvestitureRequestErrorMessage(error, t),
    };
  }

  if (!request) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title={tq("titleFallback")}
          breadcrumbs={[
            { label: tq("breadcrumbList"), href: "/dashboard/investiture-requests" },
            { label: tq("titleFallback") },
          ]}
        />
        <ErrorState
          retry
          kind={loadError?.status === 403 ? "forbidden" : "error"}
          description={loadError?.status === 403 ? undefined : (loadError?.message ?? t("errors.generic"))}
        />
      </div>
    );
  }

  return (
    <RequestDetailClientPage
      request={request}
      nowIso={new Date().toISOString()}
      viewer={viewerKindOf(user)}
      viewerId={viewerIdOf(user)}
      viewerName={getAuthUserDisplayName(user) || null}
      canReadWindow={canViewScreen(user, "investiture-settings")}
    />
  );
}
