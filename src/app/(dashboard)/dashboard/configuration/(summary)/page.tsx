import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ConfigurationFrame } from "@/components/configuration/configuration-frame";
import { ConfigurationSummaryView } from "@/components/configuration/configuration-summary-view";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { requireAdminUser } from "@/lib/auth/session";
import { getConfigurationSummary } from "@/lib/configuration/summary";
import { CONFIGURATION_INDEX_PATH } from "@/navigation/sidebar/index-pages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("nav.items");
  return { title: t("configuration") };
}

/**
 * «Resumen»: the index no longer redirects. It says in one line per area how
 * things stand today (window and pastors, achievements, variables) and links to
 * each screen; roles, audit, system and notifications keep their own menu entry.
 */
export default async function ConfigurationPage() {
  const user = await requireAdminUser();
  // The layout hides a forbidden page but renders in parallel: gate here too.
  if (!canAccessDashboardPath(user, CONFIGURATION_INDEX_PATH)) {
    return <PageAccessForbidden />;
  }

  const summary = await getConfigurationSummary();
  return (
    <ConfigurationFrame>
      <ConfigurationSummaryView summary={summary} />
    </ConfigurationFrame>
  );
}
