import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { NewRankingConfigModalContent } from "@/components/annual-rankings/new-ranking-config-modal-content";
import { FormPageFrame } from "@/components/shared/form-modal";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { loadRankingConfigPageData } from "@/lib/annual-rankings/load-ranking-config-page-data";
import { configReturnHref, readPositiveInt } from "@/lib/annual-rankings/progress-scope";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("evaluation.progress.annual.formPages");
  return { title: t("newTitle") };
}

/** Direct load / refresh of «Nuevo presupuesto»: the form as a page. */
export default async function NewAnnualRankingConfigPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdminUser();
  const t = await getTranslations("evaluation.progress.annual.formPages");

  if (!canCapability(user, "annual-folders-ranking-config", "manage_budgets")) {
    return <PageAccessForbidden />;
  }

  const params = await searchParams;
  const data = await loadRankingConfigPageData();

  return (
    <FormPageFrame
      title={t("newTitle")}
      description={t("newDescription")}
      backHref={configReturnHref(params)}
      backLabel={t("back")}
    >
      <NewRankingConfigModalContent
        data={data}
        initialClubTypeId={readPositiveInt(params.club_type_id)}
        initialYearId={readPositiveInt(params.year_id)}
      />
    </FormPageFrame>
  );
}
