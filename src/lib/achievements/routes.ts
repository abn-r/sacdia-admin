export const ACHIEVEMENTS_PATH = "/dashboard/configuration/achievements";

/**
 * The create/edit routes keep the category segment (`[categoryId]`) so the
 * intercepted modal route stays one level deep; the form lets the user change
 * the category anyway.
 */
export function newAchievementHref(categoryId: number): string {
  return `${ACHIEVEMENTS_PATH}/${categoryId}/new`;
}

export function editAchievementHref(categoryId: number, achievementId: number): string {
  return `${ACHIEVEMENTS_PATH}/${categoryId}/${achievementId}/edit`;
}
