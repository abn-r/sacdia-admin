import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { EditRankingConfigModalContent } from "@/components/annual-rankings/edit-ranking-config-modal-content";
import { EndpointErrorBanner } from "@/components/shared/endpoint-error-banner";
import { FormPageFrame } from "@/components/shared/form-modal";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { loadRankingConfigPageData } from "@/lib/annual-rankings/load-ranking-config-page-data";
import { configReturnHref } from "@/lib/annual-rankings/progress-scope";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("evaluation.progress.annual.formPages");
  return { title: t("editTitle") };
}

/** Direct load / refresh of «Editar presupuesto»: the form as a page. */
export default async function EditAnnualRankingConfigPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdminUser();
  const { id } = await params;
  const backHref = configReturnHref(await searchParams);
  const t = await getTranslations("evaluation.progress.annual.formPages");

  if (!canCapability(user, "annual-folders-ranking-config", "manage_budgets")) {
    return <PageAccessForbidden />;
  }

  const data = await loadRankingConfigPageData();
  const config = data.configs.find((item) => item.annual_ranking_config_id === id);
  if (!data.loadError && !config) notFound();

  return (
    <FormPageFrame
      title={t("editTitle")}
      description={t("editDescription")}
      backHref={backHref}
      backLabel={t("back")}
    >
      {config ? (
        <EditRankingConfigModalContent data={data} config={config} />
      ) : (
        <EndpointErrorBanner state="missing" detail={data.loadError ?? ""} />
      )}
    </FormPageFrame>
  );
}
