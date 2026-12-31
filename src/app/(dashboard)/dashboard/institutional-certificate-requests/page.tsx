import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { InstitutionalCertificateRequestListPage } from "@/components/institutional-certificate-requests/institutional-certificate-request-list-page";
import {
  INSTITUTIONAL_LIST_TABS,
  applicantNameOf,
  daysWaiting,
  isOldRequest,
  shortName,
  type InstitutionalListTab,
} from "@/components/institutional-certificate-requests/institutional-request-model";
import {
  EMPTY_INSTITUTIONAL_COUNTS,
  listInstitutionalCertificateRequests,
  type InstitutionalCertificateRequestStatus,
  type PaginatedInstitutionalCertificateRequests,
} from "@/lib/api/institutional-certificate-requests";
import { listClasses } from "@/lib/api/classes";
import { errorStateFromError } from "@/lib/api/error-state";
import { requireAdminUser } from "@/lib/auth/session";
import { listLocalFieldsForTerritory } from "@/lib/auth/territory-scope";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("institutional_certificate_requests.page");
  return { title: t("title") };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PAGE_LIMIT = 50;
const GM_CLASS_CODES = new Set(["GM-02", "GM-03"]);
const TAB_STATUS: Record<InstitutionalListTab, InstitutionalCertificateRequestStatus | "all"> = {
  pending: "PENDING_REVIEW",
  approved: "APPROVED",
  rejected: "REJECTED",
  all: "all",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function positiveInt(value: string | string[] | undefined): number | null {
  const parsed = Number(first(value));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export default async function InstitutionalCertificateRequestsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireAdminUser();
  const t = await getTranslations("institutional_certificate_requests.page");
  const params = await searchParams;

  const rawTab = first(params.tab);
  const tab: InstitutionalListTab = (INSTITUTIONAL_LIST_TABS as readonly string[]).includes(rawTab ?? "")
    ? (rawTab as InstitutionalListTab)
    : "pending";
  const q = (first(params.q) ?? "").trim();
  const classId = positiveInt(params.class);
  const fieldId = positiveInt(params.field);
  const page = positiveInt(params.page) ?? 1;
  const sort = first(params.sort) === "new" ? "newest" : "oldest";

  // Class and Field options degrade to "all" when their catalogs do not load.
  const [list, oldestPending, classes, fields] = await Promise.all([
    listInstitutionalCertificateRequests({
      status: TAB_STATUS[tab],
      page,
      limit: PAGE_LIMIT,
      sort,
      ...(q ? { q } : {}),
      ...(classId ? { class_id: classId } : {}),
      ...(fieldId ? { local_field_id: fieldId } : {}),
    }).then(
      (data) => ({ data, failure: null }),
      (error: unknown) => ({ data: null, failure: errorStateFromError(error) }),
    ),
    // The sentence under the title covers everything waiting, whatever the filters say.
    listInstitutionalCertificateRequests({ status: "PENDING_REVIEW", page: 1, limit: 1, sort: "oldest" }).catch(
      () => null,
    ),
    listClasses({ limit: 200 }).catch(() => null),
    listLocalFieldsForTerritory(user).catch(() => []),
  ]);

  const classOptions = (Array.isArray(classes) ? classes : (classes?.data ?? []))
    .filter((item) => GM_CLASS_CODES.has((item.asset_code ?? "").toUpperCase()))
    .map((item) => ({ id: item.class_id, name: item.name }));
  const fieldOptions = fields.map((field) => ({ id: field.local_field_id, name: field.name }));

  const empty: PaginatedInstitutionalCertificateRequests = {
    items: [],
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    counts: EMPTY_INSTITUTIONAL_COUNTS,
  };
  const data = list.data ?? empty;

  const pendingTotal = oldestPending?.counts.PENDING_REVIEW ?? data.counts.PENDING_REVIEW;
  const oldest = oldestPending?.items[0] ?? null;

  let description: React.ReactNode = t("description");
  if (!list.failure) {
    if (pendingTotal === 0) {
      description = t("findingNone");
    } else {
      const waited = oldest ? daysWaiting(oldest.submitted_at) : null;
      const waits = waited === null || waited === 0 ? t("waits.today") : waited === 1 ? t("waits.one") : t("waits.days", { count: waited });
      description = (
        <span>
          <b className="font-medium text-foreground">{t("findingCount", { count: pendingTotal })}</b>
          {oldest ? (
            <>
              {" "}
              {t.rich("findingOldest", {
                name: shortName(applicantNameOf(oldest)),
                waits,
                w: (chunks) => <span className={cn(isOldRequest(oldest) && "font-medium text-warning")}>{chunks}</span>,
              })}
            </>
          ) : null}{" "}
          {t("findingTail")}
        </span>
      );
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={description} />

      {list.failure ? (
        <ErrorState
          {...list.failure}
          title={t("loadError.title")}
          description={t("loadError.description")}
          retry
        />
      ) : (
        <InstitutionalCertificateRequestListPage
          requests={data.items}
          total={data.total}
          page={data.page}
          limit={data.limit || PAGE_LIMIT}
          counts={data.counts}
          tab={tab}
          filters={{ q, classId, fieldId }}
          classOptions={classOptions}
          fieldOptions={fieldOptions}
        />
      )}
    </div>
  );
}
