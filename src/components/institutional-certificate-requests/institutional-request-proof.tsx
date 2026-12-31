"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FileText } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { CertificateBatchProof } from "@/components/certificate-bulk-imports/certificate-batch-proof";
import type { CertificateBulkImportFile } from "@/lib/api/certificate-bulk-imports";

/**
 * The document of a request: the same signed-URL viewer the batches use (evidence
 * is private, no public fallback), opened on the page the row came from.
 */
export function InstitutionalRequestProof({
  batchId,
  fileId,
  fileName,
  memberName,
  fileType,
  pageCount,
  uploadedAt,
  page,
  navigationKey,
}: {
  batchId: string | null | undefined;
  fileId: string;
  fileName: string;
  /** The applicant: the zoom dialog heading already shows the file name, so the title carries the person. */
  memberName: string;
  /** Empty when unknown: the viewer then reads the kind from the signed URL. */
  fileType: string;
  pageCount?: number | null;
  uploadedAt: string;
  page?: number | null;
  navigationKey: string;
}) {
  const t = useTranslations("institutional_certificate_requests.detail.proof");

  const files = useMemo<CertificateBulkImportFile[]>(
    () =>
      batchId
        ? [
            {
              file_id: fileId,
              batch_id: batchId,
              file_url: "",
              file_name: fileName,
              file_type: fileType,
              uploaded_at: uploadedAt,
              page_count: pageCount ?? null,
            },
          ]
        : [],
    [batchId, fileId, fileName, fileType, pageCount, uploadedAt],
  );
  // Single file: only the page changes. A new row (navigationKey) drops the reviewer's manual page.
  const [pager, setPager] = useState<{ key: string; page: number } | null>(null);
  const initialPage = page && page >= 1 ? page : 1;
  const currentPage = pager && pager.key === navigationKey ? pager.page : initialPage;
  const target = useMemo(
    () => ({ fileId, page: currentPage, navigationKey }),
    [fileId, currentPage, navigationKey],
  );

  if (!batchId) {
    return <EmptyState icon={FileText} variant="no-results" title={t("unavailable")} description={t("noBatch")} />;
  }

  return (
    <CertificateBatchProof
      files={files}
      target={target}
      title={memberName}
      onChange={(_fileId, nextPage) => setPager({ key: navigationKey, page: nextPage })}
    />
  );
}
