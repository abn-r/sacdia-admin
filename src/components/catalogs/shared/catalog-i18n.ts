"use client";

import { useTranslations } from "next-intl";

/**
 * `catalogs.status` and `catalogs.words.<slug>` are read by runtime-built keys
 * (one set of words per catalog), so they go through this loose translator;
 * literal key types blow up the compiler on a union of that size.
 */
export type DynamicTranslator = {
  (key: string, values?: Record<string, string | number>): string;
  has: (key: string) => boolean;
};

export function useStatusT(): DynamicTranslator {
  return useTranslations("catalogs.status") as unknown as DynamicTranslator;
}

export type CatalogWords = {
  /** Singular, lowercase («alergia»). */
  one: string;
  /** Plural, lowercase («alergias»). */
  many: string;
  /** Grammatical gender key the status messages select on (`f` / `m`). */
  gender: string;
  /** What deactivating it does; the neutral sentence when the catalog has none of its own. */
  effect: string;
  /** Sentence for the blocked dialog: how many dependants use it. */
  blocked: (count: number | undefined) => string;
};

/**
 * The words of one catalog (`catalogs.words.<slug>`), with the neutral
 * fallbacks for a catalog that has no entry.
 */
export function useCatalogWords(
  slug: string | undefined,
  fallback?: { one: string; many: string },
): CatalogWords {
  const words = useTranslations("catalogs.words") as unknown as DynamicTranslator;
  const status = useStatusT();
  const known = Boolean(slug && words.has(`${slug}.one`));
  const read = (key: string, otherwise: string) => (known ? words(`${slug}.${key}`) : otherwise);
  const one = read("one", fallback?.one ?? "");
  const many = read("many", fallback?.many ?? `${one}s`);
  const gender = read("gender", "m");
  const hasBlocked = known && words.has(`${slug}.blocked`);
  const hasEffect = known && words.has(`${slug}.effect`);
  return {
    one,
    many,
    gender,
    effect: hasEffect ? words(`${slug}.effect`) : status("effectDefault"),
    blocked: (count) => {
      if (count === undefined) return status("blockedNoCount");
      return hasBlocked ? words(`${slug}.blocked`, { count }) : status("blockedGeneric", { count });
    },
  };
}
