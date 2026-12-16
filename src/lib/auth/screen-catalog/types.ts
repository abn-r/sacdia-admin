import type { CapabilityKey } from "@/lib/auth/generated/capability-keys";
import type { NavAccess } from "@/navigation/sidebar/nav-access";

export type { NavAccess };

export type ScreenSurface = "admin" | "app";

export type ScreenCapabilityKind = "button" | "tab" | "route" | "section";

/**
 * Gate of a capability.
 *
 * - `capability`: a key of `authorization.capabilities` (`/auth/me`). When
 *   set it decides together with `permissions`; `roles` must be `[]` and
 *   `exactRoles` is not read. The backend owns the role rule behind the key.
 * - `roles` (legacy, role-replicating gates): expanded with the backend alias
 *   table (`GlobalRolesGuard`) unless `exactRoles` is set. New gates should
 *   use `capability` instead.
 */
export type CapabilityGate = NavAccess & {
  exactRoles?: boolean;
  capability?: CapabilityKey;
  /**
   * Index-page gate: passes when ANY nested gate passes (the user can reach at
   * least one child). Used only by hub pages (`/dashboard/catalogs`,
   * `/dashboard/configuration`); when set, the other fields are not read.
   */
  anyOf?: CapabilityGate[];
};

/**
 * One verb the operator can perform inside a screen. `gate` mirrors the API
 * contract of the endpoint behind the verb: `permissions` from
 * `@RequirePermissions`, `roles` from the effective `@GlobalRoles` (method
 * overrides class). Never invent keys here — if the API has no key for the
 * verb, the verb is not declared.
 */
export type ScreenCapability = {
  /** Stable id, unique inside the screen: "create", "bulk_create", "health.read" */
  id: string;
  kind: ScreenCapabilityKind;
  gate: CapabilityGate;
  /**
   * Only for `kind: "route"`. Dashboard URL (exact or prefix) whose page gate
   * is this capability instead of the parent screen `viewAny`.
   */
  href?: string;
  /**
   * Surfaces that show this verb. Defaults to the screen's surfaces; set
   * `["admin"]` for a panel-only verb inside a screen the app also shows, so
   * the Flutter dump (and its fixture) does not carry it.
   */
  surfaces?: ScreenSurface[];
};

export type ScreenDefinition = {
  /** Equals the sidebar nav item id. */
  id: string;
  /**
   * Dashboard URL. Omit to reuse the sidebar url of the nav item with the
   * same id (the sidebar stays the single owner of URLs).
   */
  path?: string;
  /** `nav.items.*` key for a localised title. Falls back to the sidebar title. */
  titleKey?: string;
  /**
   * `exact`: the path gates only that URL and never acts as a prefix for
   * deeper unmapped URLs (hub pages: an unmapped child must stay fail-closed).
   */
  pathMatch?: "exact";
  surfaces: ScreenSurface[];
  /** Enter the screen / see it in the sidebar. Verbs never imply this. */
  viewAny: CapabilityGate;
  /**
   * Gate the Flutter mirror reads (`dumpAppCatalog`) when the app screen of
   * the same id is gated differently from the panel's. The panel never reads
   * it. Use it only for an id shared by two different screens (e.g. the
   * club's own evidence folders in the app vs. the review queue in the panel).
   */
  appViewAny?: CapabilityGate;
  capabilities: ScreenCapability[];
};

/** Resolved subject used by every evaluator (server and client). */
export type AccessSubject = {
  permissions: ReadonlySet<string>;
  roles: ReadonlySet<string>;
  capabilities: ReadonlySet<string>;
  isSuperAdmin: boolean;
};
