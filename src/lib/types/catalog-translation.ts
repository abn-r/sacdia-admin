export type CatalogLocale = "pt-BR" | "en" | "fr";

export type CatalogTranslation = {
  locale: CatalogLocale;
  name?: string | null;
  description?: string | null;
  ideal?: string | null;
};

export const CATALOG_LOCALES: CatalogLocale[] = ["pt-BR", "en", "fr"];

/** A translation row as the admin list/detail payloads return it. */
export type CatalogTranslationRow = {
  locale: string;
  name?: string | null;
  description?: string | null;
};
