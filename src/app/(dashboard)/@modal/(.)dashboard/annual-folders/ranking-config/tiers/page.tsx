import { getTranslations } from "next-intl/server";

import { RankingTiersModalContent } from "@/components/annual-rankings/ranking-tiers-modal-content";
import { RouteFormModal } from "@/components/shared/form-modal";
import { FormModalForbidden } from "@/components/shared/form-modal-forbidden";
import { loadRankingConfigPageData } from "@/lib/annual-rankings/load-ranking-config-page-data";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

export default async function RankingTiersModal() {
  const user = await requireAdminUser();
  const t = await getTranslations("evaluation.progress.annual.formPages");

  if (!canCapability(user, "annual-folders-ranking-config", "edit_recognitions")) {
    return <FormModalForbidden title={t("tiersTitle")} description={t("tiersDescription")} className="sm:max-w-lg" />;
  }

  return (
    <RouteFormModal title={t("tiersTitle")} description={t("tiersDescription")} className="sm:max-w-lg">
      <RankingTiersModalContent data={await loadRankingConfigPageData()} />
    </RouteFormModal>
  );
}
