import { EndpointErrorBanner } from "@/components/shared/endpoint-error-banner";
import { FormModalBody } from "@/components/shared/form-modal";
import { RankingTiersForm } from "@/components/annual-rankings/ranking-tiers-form";
import type { RankingConfigPageData } from "@/lib/annual-rankings/load-ranking-config-page-data";

/** Body of «Editar porcentajes»: a load error or no tiers replace the form. */
export function RankingTiersModalContent({ data }: { data: RankingConfigPageData }) {
  if (data.loadError && data.tiers.length === 0) {
    return (
      <FormModalBody>
        <EndpointErrorBanner state="missing" detail={data.loadError} />
      </FormModalBody>
    );
  }
  return <RankingTiersForm tiers={data.tiers} />;
}
