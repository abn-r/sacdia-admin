"use client";

import { useStatusT, type CatalogWords } from "./catalog-i18n";

/**
 * The sentence under the page title: «107 alergias activas · 3 inactivas.»;
 * without the delete capability it adds who can deactivate.
 */
export function useCatalogFinding(
  words: CatalogWords,
  counts: { active: number; inactive: number },
  canDeactivate: boolean,
): string {
  const t = useStatusT();
  if (counts.active + counts.inactive === 0) return t("findingEmpty", { many: words.many });
  const parts = [t("findingActive", { count: counts.active, one: words.one, many: words.many, gender: words.gender })];
  if (counts.inactive > 0) {
    parts.push(t("findingInactive", { count: counts.inactive, gender: words.gender }));
  }
  const sentence = `${parts.join(" · ")}.`;
  return canDeactivate ? sentence : `${sentence} ${t("superAdminOnly")}`;
}
