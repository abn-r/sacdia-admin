import { EndpointErrorBanner } from "@/components/shared/endpoint-error-banner";
import { FormModalBody } from "@/components/shared/form-modal";
import { AnnualFolderSetupNotice } from "@/components/annual-folders/annual-folder-setup-notice";
import { AnnualBudgetConfigForm } from "@/components/annual-rankings/annual-budget-config-form";
import type { RankingConfigPageData } from "@/lib/annual-rankings/load-ranking-config-page-data";

/**
 * Body of the "new ranking config" modal: load error or setup gap replace the
 * form (same gating as the former full page); otherwise the three-step form.
 */
export function NewRankingConfigModalContent({
  data,
  initialClubTypeId,
  initialYearId,
}: {
  data: RankingConfigPageData;
  /** Filters of «Progreso anual» the user came from. */
  initialClubTypeId?: number;
  initialYearId?: number;
}) {
  if (data.loadError) {
    return (
      <FormModalBody>
        <EndpointErrorBanner state="missing" detail={data.loadError} />
      </FormModalBody>
    );
  }

  if (data.createGap) {
    return (
      <FormModalBody>
        <AnnualFolderSetupNotice gap={data.createGap} />
      </FormModalBody>
    );
  }

  return (
    <AnnualBudgetConfigForm
      mode="create"
      configs={data.configs}
      tiers={data.tiers}
      initialClubTypeId={initialClubTypeId}
      initialYearId={initialYearId}
      unions={data.unions}
      localFields={data.localFields}
      clubTypes={data.clubTypes}
      ecclesiasticalYears={data.ecclesiasticalYears}
    />
  );
}
