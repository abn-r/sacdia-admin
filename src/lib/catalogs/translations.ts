import {
  CATALOG_LOCALES,
  type CatalogLocale,
  type CatalogTranslation,
} from "@/lib/types/catalog-translation";

type TranslationRowLike = {
  locale: string;
  name?: string | null;
  description?: string | null;
  ideal?: string | null;
};

function isCatalogLocale(value: string): value is CatalogLocale {
  return (CATALOG_LOCALES as readonly string[]).includes(value);
}

/**
 * Backend translation rows -> the form state of `TranslationsTabsField`:
 * only the non-Spanish locales it edits, empty entries dropped.
 */
export function toCatalogTranslations(
  rows: readonly TranslationRowLike[] | null | undefined,
): CatalogTranslation[] {
  const result: CatalogTranslation[] = [];
  for (const row of rows ?? []) {
    if (!isCatalogLocale(row.locale)) continue;
    const name = row.name?.trim() || null;
    const description = row.description?.trim() || null;
    const ideal = row.ideal?.trim() || null;
    if (!name && !description && !ideal) continue;
    result.push({
      locale: row.locale,
      ...(name ? { name } : {}),
      ...(description ? { description } : {}),
      ...(ideal ? { ideal } : {}),
    });
  }
  return result;
}

type FormTranslationField = "name" | "description" | "ideal";

/**
 * Reads the flat `translation_<locale>_<field>` inputs `TranslationsTabsField`
 * emits with `legacyFieldNames`. On update the API REPLACES the stored
 * translations with what it receives, so the result is `undefined` (leave them
 * as they are) unless the form really holds them: the record's translations
 * were loaded into it (`translations_loaded=1`) or the admin typed in a
 * language (`translations_dirty=1`). `[]` is only sent for a form that was
 * loaded and emptied on purpose.
 */
export function readFormTranslations(
  formData: FormData,
  fields: readonly FormTranslationField[] = ["name"],
  mode: "create" | "update" = "create",
): CatalogTranslation[] | undefined {
  const loaded = formData.get("translations_loaded") === "1";
  if (mode === "update" && !loaded && formData.get("translations_dirty") !== "1") {
    return undefined;
  }
  const result: CatalogTranslation[] = [];
  for (const locale of CATALOG_LOCALES) {
    const entry: Record<string, string> = {};
    for (const field of fields) {
      const value = String(formData.get(`translation_${locale}_${field}`) ?? "").trim();
      if (value) entry[field] = value;
    }
    if (Object.keys(entry).length > 0) result.push({ locale, ...entry } as CatalogTranslation);
  }
  // Typed and erased in a form that never showed the stored rows: `[]` would delete them.
  if (mode === "update" && !loaded && result.length === 0) return undefined;
  return result;
}
