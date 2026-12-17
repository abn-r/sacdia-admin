import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { InstitutionalCertificateRequestDetailPage } from "@/components/institutional-certificate-requests/institutional-certificate-request-detail-page";
import {
  applicantNameOf,
  toNextSummary,
  type NextPendingSummary,
} from "@/components/institutional-certificate-requests/institutional-request-model";
import {
  getInstitutionalCertificateRequestDetail,
  listInstitutionalCertificateRequests,
  type InstitutionalCertificateRequestDetail,
} from "@/lib/api/institutional-certificate-requests";
import { ApiError } from "@/lib/api/client";
import { errorStateFromError } from "@/lib/api/error-state";
import { requireAdminUser } from "@/lib/auth/session";

interface RouteProps {
  params: Promise<{ requestId: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("institutional_certificate_requests.page");
  return { title: t("title") };
}

export default async function InstitutionalCertificateRequestDetailRoute({ params }: RouteProps) {
  await requireAdminUser();
  const t = await getTranslations("institutional_certificate_requests.detail");
  const tCrumbs = await getTranslations("nav.breadcrumbs");
  const { requestId } = await params;

  let request: InstitutionalCertificateRequestDetail | null = null;
  let failure: ReturnType<typeof errorStateFromError> | null = null;

  // The oldest other request waiting feeds the "Abrir la siguiente" bar; without it the bar just says so.
  const [detail, pending] = await Promise.all([
    getInstitutionalCertificateRequestDetail(requestId).then(
      (data) => ({ data, error: null }),
      (error: unknown) => ({ data: null, error }),
    ),
    listInstitutionalCertificateRequests({ status: "PENDING_REVIEW", page: 1, limit: 2, sort: "oldest" }).catch(
      () => null,
    ),
  ]);

  if (detail.error) {
    if (detail.error instanceof ApiError && detail.error.status === 404) {
      notFound();
    }
    failure = errorStateFromError(detail.error);
  } else {
    request = detail.data;
  }

  const breadcrumbs = [
    { label: tCrumbs("home"), href: "/dashboard" },
    { label: t("breadcrumbList"), href: "/dashboard/institutional-certificate-requests" },
    { label: request ? applicantNameOf(request) : requestId.slice(0, 8).toUpperCase() },
  ];

  if (!request) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("title")} breadcrumbs={breadcrumbs} />
        <ErrorState {...(failure ?? { kind: "error" as const })} retry />
      </div>
    );
  }

  const nextItem = pending?.items.find((item) => item.request_id !== request.request_id);
  const next: NextPendingSummary | null = nextItem ? toNextSummary(nextItem) : null;

  return <InstitutionalCertificateRequestDetailPage request={request} next={next} breadcrumbs={breadcrumbs} />;
}
