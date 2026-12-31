import { CATALOG_LOCALES, type CatalogTranslation } from "@/lib/types/catalog-translation";

/** The `translation_<locale>_name` fields `TranslationsTabsField` emits with `legacyFieldNames`. */
export function readNameTranslations(formData: FormData): CatalogTranslation[] {
  const result: CatalogTranslation[] = [];
  for (const locale of CATALOG_LOCALES) {
    const name = String(formData.get(`translation_${locale}_name`) ?? "").trim();
    if (name) result.push({ locale, name });
  }
  return result;
}
