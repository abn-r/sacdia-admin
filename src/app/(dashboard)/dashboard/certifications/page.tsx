import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { CertificationsOverview } from "@/components/certifications/certifications-overview";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { PageHeader } from "@/components/shared/page-header";
import { listCertifications } from "@/lib/api/certifications";
import { errorStateFromError } from "@/lib/api/error-state";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { normalizeCertificationListPage, type CertificationListItem } from "@/lib/certifications/list";

/** Enough for every certification in one page: there are a handful, never hundreds. */
const LIST_LIMIT = 100;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("evaluation.certYear.certifications.page");
  return { title: t("title") };
}

export default async function CertificationsPage() {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "certifications-list")) {
    return <PageAccessForbidden />;
  }

  const t = await getTranslations("evaluation.certYear.certifications.page");

  let items: CertificationListItem[] | null = null;
  let failure: ReturnType<typeof errorStateFromError> | null = null;
  try {
    items = normalizeCertificationListPage(await listCertifications({ limit: LIST_LIMIT })).items.filter(
      (item) => item.active && item.certification_id > 0,
    );
  } catch (error) {
    failure = errorStateFromError(error);
  }

  // A2: with one active certification the list says nothing; open it.
  if (items && items.length === 1) {
    redirect(`/dashboard/certifications/${items[0].certification_id}`);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("title")}
        description={items && items.length > 0 ? t("listFinding", { count: items.length }) : undefined}
      />
      {failure ? (
        <ErrorState kind={failure.kind} detail={failure.detail} icon={ShieldCheck} title={t("loadFailed")} retry />
      ) : items && items.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={t("emptyTitle")} description={t("emptyText")} />
      ) : items ? (
        <CertificationsOverview items={items} />
      ) : null}
    </div>
  );
}
