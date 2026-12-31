import { getTranslations } from "next-intl/server";

import { NewRankingConfigModalContent } from "@/components/annual-rankings/new-ranking-config-modal-content";
import { RouteFormModal } from "@/components/shared/form-modal";
import { FormModalForbidden } from "@/components/shared/form-modal-forbidden";
import { loadRankingConfigPageData } from "@/lib/annual-rankings/load-ranking-config-page-data";
import { readPositiveInt } from "@/lib/annual-rankings/progress-scope";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

export default async function NewAnnualRankingConfigModal({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdminUser();
  const t = await getTranslations("evaluation.progress.annual.formPages");

  if (!canCapability(user, "annual-folders-ranking-config", "manage_budgets")) {
    return <FormModalForbidden title={t("newTitle")} description={t("newDescription")} className="sm:max-w-2xl" />;
  }

  const params = await searchParams;
  const data = await loadRankingConfigPageData();

  return (
    <RouteFormModal title={t("newTitle")} description={t("newDescription")} className="sm:max-w-2xl">
      <NewRankingConfigModalContent
        data={data}
        initialClubTypeId={readPositiveInt(params.club_type_id)}
        initialYearId={readPositiveInt(params.year_id)}
      />
    </RouteFormModal>
  );
}
