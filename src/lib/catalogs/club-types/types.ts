import type { CatalogTranslation, CatalogTranslationRow } from "@/lib/types/catalog-translation";

export type AdminClubType = {
  club_type_id: number;
  name: string;
  active: boolean;
  created_at: string | null;
  modified_at: string | null;
  translations?: CatalogTranslationRow[];
};

export type ClubTypePayload = {
  name: string;
  active?: boolean;
  translations?: CatalogTranslation[];
};
