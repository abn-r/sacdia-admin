import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  RequestsListClientPage,
  type RequestsListLoadError,
} from "@/components/investiture-requests/requests-list-client-page";
import {
  getInvestitureRequestErrorCode,
  getInvestitureRequestErrorMessage,
} from "@/components/investiture-requests/investiture-request-errors";
import { ApiError } from "@/lib/api/client";
import {
  getActiveEcclesiasticalYearId,
  listEcclesiasticalYears,
  type EcclesiasticalYear,
} from "@/lib/api/catalogs";
import {
  listInvestitureRequestsForAuthorizer,
  type InvestitureRequest,
} from "@/lib/api/investiture-requests";
import { viewerKindOf } from "@/components/investiture-requests/viewer-kind";
import { isSuperAdminUser } from "@/lib/auth/roles";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { listLocalFieldsForTerritory } from "@/lib/auth/territory-scope";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function parseYearParam(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("queues.investitures.list");
  return { title: t("title") };
}

export default async function InvestitureRequestsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireAdminUser();
  const t = await getTranslations("investiture_requests");
  const params = await searchParams;
  const viewer = viewerKindOf(user);
  const canViewRequests = canViewScreen(user, "investiture-requests");
  const canReadWindow = canViewScreen(user, "investiture-settings");
  const localFieldId = parseYearParam(params.local_field_id);

  const yearId =
    parseYearParam(params.year) ?? (await getActiveEcclesiasticalYearId());

  // Only the super-admin sees every Field, so only he gets the Campo filter.
  let fields: Array<{ id: number; name: string }> = [];
  if (isSuperAdminUser(user)) {
    try {
      fields = (await listLocalFieldsForTerritory(user)).map((field) => ({
        id: field.local_field_id,
        name: field.name,
      }));
    } catch {
      // The filter degrades to none; the list still loads.
    }
  }

  let years: EcclesiasticalYear[] = [];
  try {
    years = await listEcclesiasticalYears();
  } catch {
    // The selector degrades to an empty list; the requests still load.
  }

  let requests: InvestitureRequest[] = [];
  let loadError: RequestsListLoadError | null = null;

  if (yearId !== null && canViewRequests) {
    try {
      requests = await listInvestitureRequestsForAuthorizer(yearId, {
        includeResolved: true,
        ...(localFieldId ? { localFieldId } : {}),
      });
    } catch (error) {
      loadError = {
        status: error instanceof ApiError ? error.status : null,
        code: getInvestitureRequestErrorCode(error),
        message: getInvestitureRequestErrorMessage(error, t),
      };
    }
  }

  return (
    <RequestsListClientPage
      requests={requests}
      yearId={yearId}
      years={years}
      loadError={loadError}
      nowIso={new Date().toISOString()}
      viewer={viewer}
      canViewRequests={canViewRequests}
      canReadWindow={canReadWindow}
      fields={fields}
      localFieldId={localFieldId}
    />
  );
}
