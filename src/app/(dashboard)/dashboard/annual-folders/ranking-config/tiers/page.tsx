import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { RankingTiersModalContent } from "@/components/annual-rankings/ranking-tiers-modal-content";
import { FormPageFrame } from "@/components/shared/form-modal";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { loadRankingConfigPageData } from "@/lib/annual-rankings/load-ranking-config-page-data";
import { configReturnHref } from "@/lib/annual-rankings/progress-scope";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("evaluation.progress.annual.formPages");
  return { title: t("tiersTitle") };
}

/** Direct load / refresh of «Editar porcentajes»: the national recognitions form as a page. */
export default async function RankingTiersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdminUser();
  const backHref = configReturnHref(await searchParams);
  const t = await getTranslations("evaluation.progress.annual.formPages");

  if (!canCapability(user, "annual-folders-ranking-config", "edit_recognitions")) {
    return <PageAccessForbidden />;
  }

  return (
    <FormPageFrame
      title={t("tiersTitle")}
      description={t("tiersDescription")}
      backHref={backHref}
      backLabel={t("back")}
    >
      <RankingTiersModalContent data={await loadRankingConfigPageData()} />
    </FormPageFrame>
  );
}
