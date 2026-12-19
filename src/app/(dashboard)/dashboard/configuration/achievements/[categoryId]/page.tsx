import { redirect } from "next/navigation";

import { ACHIEVEMENTS_PATH } from "@/lib/achievements/routes";

/** Logros is one screen now: the per-category list redirects to it. */
export default function CategoryAchievementsRedirect(): never {
  redirect(ACHIEVEMENTS_PATH);
}
