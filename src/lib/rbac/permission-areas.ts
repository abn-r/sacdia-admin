/**
 * How the permission catalog reads in Roles y permisos: permission keys
 * (`resource:action`) are grouped by resource into areas (the way the sidebar
 * groups the screens), one row per resource with one chip per action.
 */

export type PermissionAreaId =
  | "clubs"
  | "members"
  | "activities"
  | "classes"
  | "certs"
  | "folders"
  | "progress"
  | "camporees"
  | "money"
  | "ops"
  | "territory"
  | "admin"
  | "other";

export const PERMISSION_AREAS: ReadonlyArray<{
  id: PermissionAreaId;
  resources: readonly string[];
}> = [
  { id: "clubs", resources: ["clubs", "club_instances", "club_sections", "units", "club_enrollments"] },
  {
    id: "members",
    resources: [
      "users",
      "club_members",
      "club_roles",
      "dependents",
      "registration",
      "role_requirements",
      "consent",
      "post_registration",
      "guardianship",
      "health",
      "emergency_contacts",
    ],
  },
  { id: "activities", resources: ["activities", "attendance", "qr"] },
  {
    id: "classes",
    resources: ["classes", "honors", "honor_categories", "user_honors", "investiture", "validation"],
  },
  { id: "certs", resources: ["certifications", "user_certifications", "service_credentials"] },
  {
    id: "folders",
    resources: [
      "annual_folders",
      "annual_folder_templates",
      "evidence_folders",
      "folders",
      "user_folders",
      "award_categories",
      "scoring_categories",
    ],
  },
  {
    id: "progress",
    resources: [
      "rankings",
      "member_rankings",
      "section_rankings",
      "ranking_weights",
      "member_ranking_weights",
      "mom",
      "achievements",
    ],
  },
  {
    id: "camporees",
    resources: ["camporees", "camporee_events", "camporee_event_types", "camporee-orders", "camporee-supplies"],
  },
  { id: "money", resources: ["finances", "field-payment-orders", "insurance", "inventory", "materiales"] },
  {
    id: "ops",
    resources: [
      "reports",
      "requests",
      "coordination",
      "notifications",
      "resources",
      "resource_categories",
      "dashboard",
    ],
  },
  {
    id: "territory",
    resources: ["countries", "unions", "local_fields", "districts", "churches", "ecclesiastical_years", "catalogs"],
  },
  { id: "admin", resources: ["roles", "permissions", "audit"] },
];

/** Resources the catalog does not know yet land here, so a new key is never hidden. */
export const OTHER_AREA_ID: PermissionAreaId = "other";

const AREA_BY_RESOURCE: ReadonlyMap<string, PermissionAreaId> = new Map(
  PERMISSION_AREAS.flatMap((area) => area.resources.map((resource) => [resource, area.id] as const)),
);

const ACTION_ORDER = ["read", "create", "update", "delete"];

const DESTRUCTIVE_KEYWORDS = ["delete", "destroy", "purge", "remove", "revoke"];
const SENSITIVE_PREFIXES = ["health:", "emergency_contacts:", "guardianship:", "post_registration:"] as const;

/** Delete-type permission (the review warns when a role gains one). */
export function isDestructivePermission(name: string): boolean {
  const lower = name.toLowerCase();
  return DESTRUCTIVE_KEYWORDS.some((keyword) => lower.includes(keyword));
}

/** Health, emergency contacts, guardianship and post-registration data of minors. */
export function isSensitivePermission(name: string): boolean {
  const lower = name.toLowerCase();
  return SENSITIVE_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

export function splitPermissionKey(key: string): { resource: string; action: string } {
  const index = key.indexOf(":");
  if (index < 0) return { resource: key, action: "" };
  return { resource: key.slice(0, index), action: key.slice(index + 1) };
}

export function areaOfResource(resource: string): PermissionAreaId {
  return AREA_BY_RESOURCE.get(resource) ?? OTHER_AREA_ID;
}

export type PermissionRow = {
  id: string;
  key: string;
  resource: string;
  action: string;
  areaId: PermissionAreaId;
  sensitive: boolean;
  destructive: boolean;
};

export type ResourceGroup = { resource: string; rows: PermissionRow[] };
export type AreaGroup = { id: PermissionAreaId; resources: ResourceGroup[]; rows: PermissionRow[] };

export function toPermissionRow(permission: { permission_id: string; permission_name: string }): PermissionRow {
  const { resource, action } = splitPermissionKey(permission.permission_name);
  return {
    id: permission.permission_id,
    key: permission.permission_name,
    resource,
    action,
    areaId: areaOfResource(resource),
    sensitive: isSensitivePermission(permission.permission_name),
    destructive: isDestructivePermission(permission.permission_name),
  };
}

function areaIndex(id: PermissionAreaId): number {
  const index = PERMISSION_AREAS.findIndex((area) => area.id === id);
  return index < 0 ? PERMISSION_AREAS.length : index;
}

function compareRows(a: PermissionRow, b: PermissionRow): number {
  const byArea = areaIndex(a.areaId) - areaIndex(b.areaId);
  if (byArea !== 0) return byArea;
  if (a.resource !== b.resource) {
    const list = PERMISSION_AREAS.find((area) => area.id === a.areaId)?.resources ?? [];
    const ia = list.indexOf(a.resource);
    const ib = list.indexOf(b.resource);
    if (ia !== ib) return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.resource.localeCompare(b.resource);
  }
  const oa = ACTION_ORDER.indexOf(a.action);
  const ob = ACTION_ORDER.indexOf(b.action);
  return (oa < 0 ? 99 : oa) - (ob < 0 ? 99 : ob) || a.action.localeCompare(b.action);
}

/** Active permissions as rows in reading order: area, resource, then read/create/update/delete first. */
export function buildPermissionRows(
  permissions: ReadonlyArray<{ permission_id: string; permission_name: string; active?: boolean }>,
): PermissionRow[] {
  return permissions
    .filter((permission) => permission.active !== false)
    .map(toPermissionRow)
    .sort(compareRows);
}

/** Rows (already sorted) grouped by area, then by resource. Empty areas are left out. */
export function groupRowsByArea(rows: readonly PermissionRow[]): AreaGroup[] {
  const groups: AreaGroup[] = [];
  for (const row of rows) {
    let area = groups.find((group) => group.id === row.areaId);
    if (!area) {
      area = { id: row.areaId, resources: [], rows: [] };
      groups.push(area);
    }
    area.rows.push(row);
    let resource = area.resources.find((item) => item.resource === row.resource);
    if (!resource) {
      resource = { resource: row.resource, rows: [] };
      area.resources.push(resource);
    }
    resource.rows.push(row);
  }
  return groups;
}

/** Rows the area select-all touches: delete-type and sensitive ones stay explicit. */
export function safeRows(rows: readonly PermissionRow[]): PermissionRow[] {
  return rows.filter((row) => !row.destructive && !row.sensitive);
}

export type DraftDiff = { added: string[]; removed: string[] };

/** What a draft set gains and loses against the saved one (ids). */
export function diffSets(saved: ReadonlySet<string>, draft: ReadonlySet<string>): DraftDiff {
  return {
    added: [...draft].filter((id) => !saved.has(id)),
    removed: [...saved].filter((id) => !draft.has(id)),
  };
}

export type ReviewRisks = {
  /** Sensitive permissions the role gains. */
  sensitiveGained: PermissionRow[];
  /** Delete-type permissions the role gains. */
  deleteGained: PermissionRow[];
  /** Areas where the role had access and ends with none. */
  areasEmptied: PermissionAreaId[];
};

export function computeRisks(
  rowsById: ReadonlyMap<string, PermissionRow>,
  saved: ReadonlySet<string>,
  draft: ReadonlySet<string>,
): ReviewRisks {
  const diff = diffSets(saved, draft);
  const added = diff.added.map((id) => rowsById.get(id)).filter((row): row is PermissionRow => Boolean(row));
  const countByArea = (set: ReadonlySet<string>) => {
    const counts = new Map<PermissionAreaId, number>();
    for (const id of set) {
      const row = rowsById.get(id);
      if (row) counts.set(row.areaId, (counts.get(row.areaId) ?? 0) + 1);
    }
    return counts;
  };
  const before = countByArea(saved);
  const after = countByArea(draft);
  const areasEmptied = [...before.keys()]
    .filter((id) => !after.get(id))
    .sort((a, b) => areaIndex(a) - areaIndex(b));
  return {
    sensitiveGained: added.filter((row) => row.sensitive),
    deleteGained: added.filter((row) => row.destructive),
    areasEmptied,
  };
}

export function hasRisks(risks: ReviewRisks): boolean {
  return risks.sensitiveGained.length > 0 || risks.deleteGained.length > 0 || risks.areasEmptied.length > 0;
}
