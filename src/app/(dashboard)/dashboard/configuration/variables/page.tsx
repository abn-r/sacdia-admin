import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { VariablesScreen } from "@/components/system-config/variables-screen";
import { ApiError } from "@/lib/api/client";
import { getSystemConfigs, type SystemConfig } from "@/lib/api/system-config";
import { getAuthUserDisplayName } from "@/lib/auth/display-name";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { requireAdminUser } from "@/lib/auth/session";
import { listLocalFieldsForTerritory } from "@/lib/auth/territory-scope";
import { Settings2 } from "lucide-react";

const VARIABLES_PATH = "/dashboard/configuration/variables";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.configuration.rail");
  return { title: t("items.variables") };
}

/**
 * Variables (V2). The API publishes each variable's type, range, topic and who
 * reads it; the screen turns that into one row per variable with its effect in
 * words. Whoever can open the screen can save (the API checks the same role).
 */
export default async function ConfigurationVariablesPage() {
  const user = await requireAdminUser();
  if (!canAccessDashboardPath(user, VARIABLES_PATH)) return <PageAccessForbidden />;
  const t = await getTranslations("settings.pages.root");

  let configs: SystemConfig[] = [];
  let failed: ApiError | Error | null = null;
  try {
    configs = await getSystemConfigs();
  } catch (error) {
    failed = error instanceof Error ? error : new Error(t("loadFailed"));
  }

  if (failed) {
    return (
      <ErrorState
        variant="inline"
        retry
        kind={failed instanceof ApiError && failed.status === 403 ? "forbidden" : "error"}
        description={failed instanceof ApiError ? failed.message : undefined}
      />
    );
  }

  if (configs.length === 0) {
    return <EmptyState icon={Settings2} title={t("emptyTitle")} description={t("emptyDescription")} />;
  }

  let fields: { id: number; name: string }[] = [];
  try {
    fields = (await listLocalFieldsForTerritory(user)).map((field) => ({
      id: field.local_field_id,
      name: field.name,
    }));
  } catch {
    // The field list only feeds the field-list variable; the rest of the screen still works.
  }

  return (
    <VariablesScreen
      initialConfigs={configs}
      fields={fields}
      canWrite
      currentUserId={user.id}
      currentUserName={getAuthUserDisplayName(user)}
    />
  );
}
