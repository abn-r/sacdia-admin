import { listClubTypes } from "@/lib/api/catalogs";
import {
  getPublishTargets,
  listResourceCategories,
  type ClubTypeRef,
  type PublishTarget,
  type ResourceCategory,
} from "@/lib/api/resources";
import { unwrapApiData } from "@/lib/api/unwrap";
import type { AuthUser } from "@/lib/auth/types";
import { canCapability, canViewScreen } from "@/lib/auth/screen-catalog";
import { readAuthorizationTerritory, resolveAdminTerritoryScope } from "@/lib/auth/territory-scope";
import type { ResourceAccess, ViewerTier } from "@/lib/resources/resource-display";

export type ResourcesAccess = ResourceAccess & {
  read: boolean;
  /** «Eliminados» and «Restaurar» (`resources:delete`, contract §5.2). */
  restore: boolean;
  categories: { read: boolean; create: boolean; update: boolean; delete: boolean };
};

/** Who may do what on Recursos (screen catalog). Row-level rights come from the API. */
export function resourcesAccess(user: AuthUser): ResourcesAccess {
  return {
    read: canViewScreen(user, "resources-list"),
    canCreate: canCapability(user, "resources-list", "create"),
    canUpdate: canCapability(user, "resources-list", "update"),
    canDelete: canCapability(user, "resources-list", "delete"),
    restore: canCapability(user, "resources-list", "restore"),
    categories: {
      read: canViewScreen(user, "resources-categories"),
      create: canCapability(user, "resources-categories", "create"),
      update: canCapability(user, "resources-categories", "update"),
      delete: canCapability(user, "resources-categories", "delete"),
    },
  };
}

export type ResourcesViewer = { tier: ViewerTier; anchor: string | null };

/** Viewer's anchor in words for the header line (display only; the API scopes). */
export function resourcesViewer(user: AuthUser): ResourcesViewer {
  const territory = readAuthorizationTerritory(user);
  if (territory.level === "open" || territory.level === "unconfigured") return { tier: "open", anchor: null };
  const scope = resolveAdminTerritoryScope(user);
  switch (scope.level) {
    case "division":
      return { tier: "division", anchor: scope.divisionName ?? null };
    case "union":
      return { tier: "union", anchor: scope.unionName ?? null };
    case "local_field":
      return { tier: "local_field", anchor: scope.localFieldName ?? null };
    default:
      return { tier: "all", anchor: null };
  }
}

export const DEFAULT_CLUB_TYPES: ClubTypeRef[] = [
  { club_type_id: 1, name: "Aventureros" },
  { club_type_id: 2, name: "Conquistadores" },
  { club_type_id: 3, name: "Guías Mayores" },
];

/** Club types for filters and forms; the three known ones if the catalog fails. */
export async function loadClubTypes(): Promise<ClubTypeRef[]> {
  try {
    const data = unwrapApiData<unknown>(await listClubTypes());
    const items = Array.isArray(data) ? data : [];
    const types = items.flatMap((item: Record<string, unknown>) => {
      const id = Number(item.club_type_id ?? item.id);
      const name = typeof item.name === "string" ? item.name.trim() : "";
      return Number.isFinite(id) && id > 0 && name ? [{ club_type_id: id, name }] : [];
    });
    return types.length > 0 ? types : DEFAULT_CLUB_TYPES;
  } catch {
    return DEFAULT_CLUB_TYPES;
  }
}

export function actorName(user: AuthUser): string {
  return [user.name, user.paternal_last_name].filter(Boolean).join(" ").trim() || user.email;
}

export type UploadSheetData = {
  targets: PublishTarget[] | null;
  categories: ResourceCategory[];
  categoriesFailed: boolean;
  clubTypes: ClubTypeRef[];
  actorName: string;
};

/** Data of «Subir recurso»; null when the viewer may not create resources. */
export async function loadUploadSheet(user: AuthUser): Promise<UploadSheetData | null> {
  if (!canCapability(user, "resources-list", "create")) return null;
  const [targets, categories, clubTypes] = await Promise.allSettled([
    getPublishTargets(),
    listResourceCategories(),
    loadClubTypes(),
  ]);
  return {
    targets: targets.status === "fulfilled" ? targets.value : null,
    categories: categories.status === "fulfilled" ? categories.value.filter((category) => category.active) : [],
    categoriesFailed: categories.status === "rejected",
    clubTypes: clubTypes.status === "fulfilled" ? clubTypes.value : DEFAULT_CLUB_TYPES,
    actorName: actorName(user),
  };
}
