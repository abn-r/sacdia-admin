import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { EditRankingConfigModalContent } from "@/components/annual-rankings/edit-ranking-config-modal-content";
import { EndpointErrorBanner } from "@/components/shared/endpoint-error-banner";
import { FormModalBody, RouteFormModal } from "@/components/shared/form-modal";
import { FormModalForbidden } from "@/components/shared/form-modal-forbidden";
import { loadRankingConfigPageData } from "@/lib/annual-rankings/load-ranking-config-page-data";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

export default async function EditAnnualRankingConfigModal({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAdminUser();
  const { id } = await params;
  const t = await getTranslations("evaluation.progress.annual.formPages");

  if (!canCapability(user, "annual-folders-ranking-config", "manage_budgets")) {
    return <FormModalForbidden title={t("editTitle")} description={t("editDescription")} className="sm:max-w-2xl" />;
  }

  const data = await loadRankingConfigPageData();
  const config = data.configs.find((item) => item.annual_ranking_config_id === id);
  if (!data.loadError && !config) notFound();

  return (
    <RouteFormModal title={t("editTitle")} description={t("editDescription")} className="sm:max-w-2xl">
      {config ? (
        <EditRankingConfigModalContent data={data} config={config} />
      ) : (
        <FormModalBody>
          <EndpointErrorBanner state="missing" detail={data.loadError ?? ""} />
        </FormModalBody>
      )}
    </RouteFormModal>
  );
}
