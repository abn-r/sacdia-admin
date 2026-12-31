import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ErrorState } from "@/components/shared/error-state";
import { PageHeader } from "@/components/shared/page-header";
import { CertificateBatchReview } from "@/components/certificate-bulk-imports/certificate-batch-review";
import {
  getCertificateBulkImportDetail,
  listCertificateBulkImports,
  type CertificateBulkImportBatch,
} from "@/lib/api/certificate-bulk-imports";
import { ApiError } from "@/lib/api/client";
import { errorStateFromError } from "@/lib/api/error-state";
import { requireAdminUser } from "@/lib/auth/session";

interface CertificateBulkImportDetailRouteProps {
  params: Promise<{ batchId: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("certificate_bulk_imports.page");
  return { title: t("title") };
}

/** First batch of the «Por decidir» tab other than this one, for «Siguiente carga». Best effort. */
async function findNextBatchId(batchId: string): Promise<string | null> {
  try {
    const { items } = await listCertificateBulkImports({ tab: "decide", limit: 2 });
    return items.find((item) => item.batch_id !== batchId)?.batch_id ?? null;
  } catch {
    return null;
  }
}

export default async function CertificateBulkImportDetailRoute({
  params,
}: CertificateBulkImportDetailRouteProps) {
  await requireAdminUser();
  const t = await getTranslations("certificate_bulk_imports.detail");
  const tCrumbs = await getTranslations("nav.breadcrumbs");
  const { batchId } = await params;

  let batch: CertificateBulkImportBatch | null = null;
  let failure: ReturnType<typeof errorStateFromError> | null = null;

  try {
    batch = await getCertificateBulkImportDetail(batchId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    failure = errorStateFromError(error);
  }

  if (!batch) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title={t("crumb")}
          breadcrumbs={[
            { label: tCrumbs("home"), href: "/dashboard" },
            { label: t("crumb"), href: "/dashboard/certificate-bulk-imports" },
            { label: batchId.slice(0, 8) },
          ]}
        />
        <ErrorState {...(failure ?? { kind: "error" as const })} title={t("loadError")} retry />
      </div>
    );
  }

  const nextBatchId = await findNextBatchId(batch.batch_id);

  return <CertificateBatchReview batch={batch} nextBatchId={nextBatchId} />;
}
