import { getTranslations } from "next-intl/server";
import { CertificateBatchQueueSkeleton } from "@/components/certificate-bulk-imports/certificate-batch-skeleton";

export default async function Loading() {
  const t = await getTranslations("shared.pageSkeleton");
  return <CertificateBatchQueueSkeleton label={t("loading")} />;
}
