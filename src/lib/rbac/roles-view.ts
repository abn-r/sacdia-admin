/**
 * URL contract of Roles y permisos: one entry, tab in `?tab=`, selected role in
 * `?role=<id>`, role pane in `?pane=perms|people|history` and the role to compare
 * with in `?compare=<id>`. Pure helpers so the server page, the client pieces and
 * the legacy redirects (`/matrix`, `/permissions`, `/rbac/user-permissions`) agree.
 */

export const ROLES_TABS = ["roles", "direct", "catalog"] as const;
export type RolesTab = (typeof ROLES_TABS)[number];
export const DEFAULT_ROLES_TAB: RolesTab = "roles";

export const ROLE_PANES = ["perms", "people", "history"] as const;
export type RolePane = (typeof ROLE_PANES)[number];
export const DEFAULT_ROLE_PANE: RolePane = "perms";

export const ROLES_BASE_PATH = "/dashboard/configuration/roles";

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  const trimmed = v?.trim();
  return trimmed ? trimmed : undefined;
}

/** Tab the user asked for, if it is one they can see; otherwise the first visible one. */
export function resolveRolesTab(
  requested: string | string[] | undefined,
  visible: readonly RolesTab[],
): RolesTab | null {
  const v = first(requested);
  if (v && (visible as readonly string[]).includes(v)) return v as RolesTab;
  return visible[0] ?? null;
}

export function resolveRolePane(requested: string | string[] | undefined): RolePane {
  const v = first(requested);
  return v && (ROLE_PANES as readonly string[]).includes(v) ? (v as RolePane) : DEFAULT_ROLE_PANE;
}

export type RolesHrefOptions = {
  /** Selected role of the Roles tab. */
  role?: string;
  pane?: RolePane;
  /** Role the selected one is compared with. */
  compare?: string;
};

/** The first visible tab is the default of the page, so it carries no `?tab=`. */
export function buildRolesHref(
  tab: RolesTab,
  options: RolesHrefOptions = {},
  /** Tab that needs no `?tab=`; `null` always writes it (redirect targets). */
  defaultTab: RolesTab | null = DEFAULT_ROLES_TAB,
): string {
  const qs = new URLSearchParams();
  if (tab !== defaultTab) qs.set("tab", tab);
  if (tab === "roles") {
    if (options.role) qs.set("role", options.role);
    if (options.role && options.pane && options.pane !== DEFAULT_ROLE_PANE) qs.set("pane", options.pane);
    if (options.role && options.compare) qs.set("compare", options.compare);
  }
  const s = qs.toString();
  return s ? `${ROLES_BASE_PATH}?${s}` : ROLES_BASE_PATH;
}

/**
 * Redirect targets are always explicit (`?tab=…`): the default tab depends on
 * the viewer's permissions, so the target cannot rely on it.
 */
function explicit(tab: RolesTab, options: RolesHrefOptions = {}): string {
  return buildRolesHref(tab, options, null);
}

/** `/dashboard/configuration/roles/<id>` (old editor page) -> that role on the Roles tab. */
export function legacyRoleHref(roleId: string): string {
  return buildRolesHref("roles", { role: roleId });
}

/** `/dashboard/configuration/matrix[?role=<id>]` -> the role on the Roles tab. */
export function legacyMatrixHref(params: RawParams): string {
  const role = first(params.role) ?? first(params.roleId);
  return explicit("roles", role ? { role } : {});
}

/** `/dashboard/configuration/permissions[?page=&limit=]` -> catalog tab. */
export function legacyPermissionsHref(): string {
  return explicit("catalog");
}

/** `/dashboard/rbac/user-permissions` -> direct permissions tab. */
export function legacyUserPermissionsHref(): string {
  return explicit("direct");
}
