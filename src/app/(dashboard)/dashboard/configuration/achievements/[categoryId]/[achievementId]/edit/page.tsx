import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RouteFormModal } from "@/components/shared/form-modal";
import { FormModalForbidden } from "@/components/shared/form-modal-forbidden";
import { EndpointErrorBanner } from "@/components/shared/endpoint-error-banner";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { updateAchievementAction } from "@/lib/achievements/actions";
import {
  achievementsListHref,
  loadEditAchievementFormData,
} from "@/lib/achievements/achievement-form-data";
import { AchievementForm } from "@/app/(dashboard)/dashboard/configuration/achievements/_components/achievement-form";
import AchievementsPage from "@/app/(dashboard)/dashboard/configuration/achievements/page";

type Params = Promise<{ categoryId: string; achievementId: string }>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("achievements.pages.detailEdit");
  return { title: t("title") };
}

/**
 * Direct load / refresh: the category's achievements list renders underneath
 * and the form opens as the same modal the intercepted route shows.
 */
export default async function EditAchievementPage({ params }: { params: Params }) {
  const user = await requireAdminUser();
  const t = await getTranslations("achievements.pages.detailEdit");
  const { categoryId: categoryIdRaw, achievementId: achievementIdRaw } = await params;

  // Same gate as the achievements pages and actions (`admin-system-achievements.manage`).
  if (!canCapability(user, "admin-system-achievements", "manage")) {
    return (
      <FormModalForbidden
        title={t("title")}
        description={undefined}
        className="sm:max-w-3xl"
        dismissHref={achievementsListHref()}
      />
    );
  }

  const data = await loadEditAchievementFormData(categoryIdRaw, achievementIdRaw);
  const listHref = achievementsListHref();

  return (
    <>
      <AchievementsPage />
      <RouteFormModal
        title={t("title")}
        description={data.achievementName}
        className="sm:max-w-3xl"
        dismissHref={listHref}
      >
        {data.loadError ? (
          <div className="px-6 pb-4">
            <EndpointErrorBanner state="missing" detail={data.loadError} />
          </div>
        ) : null}
        {data.achievement ? (
          <AchievementForm
            mode="edit"
            achievement={data.achievement}
            achievementId={data.achievementId}
            categoryId={data.categoryId}
            categories={data.categories}
            allAchievements={data.allAchievements}
            events={data.events}
            earnedCount={data.earnedCount}
            formAction={updateAchievementAction}
            actionState={{}}
            cancelHref={listHref}
          />
        ) : null}
      </RouteFormModal>
    </>
  );
}
