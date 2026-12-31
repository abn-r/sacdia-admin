import type { CatalogTranslation, CatalogTranslationRow } from "@/lib/types/catalog-translation";

export type AdminCountry = {
  country_id: number;
  name: string;
  abbreviation: string;
  active: boolean;
  created_at: string | null;
  modified_at: string | null;
  translations?: CatalogTranslationRow[];
};

export type CountryPayload = {
  name: string;
  abbreviation: string;
  active?: boolean;
  translations?: CatalogTranslation[];
};
