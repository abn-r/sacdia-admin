import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ErrorState } from "@/components/shared/error-state";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { ApiError } from "@/lib/api/client";
import { listAchievementCategoriesAdmin, listAchievementsAdmin } from "@/lib/api/achievements";
import { toAchievementRows, toCategoryRows, type AchievementRow, type CategoryRow } from "@/lib/achievements/admin-list";
import { ACHIEVEMENTS_PATH } from "@/lib/achievements/routes";
import { canAccessDashboardPath } from "@/lib/auth/require-page-access";
import { requireAdminUser } from "@/lib/auth/session";
import { canCapability } from "@/lib/auth/screen-catalog";
import { AchievementsScreen } from "@/app/(dashboard)/dashboard/configuration/achievements/_components/achievements-screen";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.configuration.rail");
  return { title: t("items.achievements") };
}

/**
 * Logros (V2): one screen with every category. The old `[categoryId]` pages
 * redirect here; create and edit are modals over this screen.
 */
export default async function AchievementsPage() {
  const user = await requireAdminUser();
  if (!canAccessDashboardPath(user, ACHIEVEMENTS_PATH)) return <PageAccessForbidden />;

  let loaded: { rows: AchievementRow[]; categories: CategoryRow[] } | null = null;
  let failure: unknown = null;
  try {
    const [achievements, categories] = await Promise.all([
      listAchievementsAdmin({ limit: 500 }),
      listAchievementCategoriesAdmin({ limit: 200 }),
    ]);
    loaded = { rows: toAchievementRows(achievements), categories: toCategoryRows(categories) };
  } catch (error) {
    failure = error;
  }

  if (loaded) {
    return (
      <AchievementsScreen
        rows={loaded.rows}
        categories={loaded.categories}
        canManage={canCapability(user, "admin-system-achievements", "manage")}
      />
    );
  }
  return (
    <ErrorState
      variant="inline"
      retry
      kind={
        failure instanceof ApiError
          ? failure.status === 403
            ? "forbidden"
            : failure.status === 429
              ? "rateLimited"
              : "error"
          : "error"
      }
      description={failure instanceof ApiError ? failure.message : undefined}
    />
  );
}
