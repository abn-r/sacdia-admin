export type Permission = {
  permission_id: string;
  permission_name: string;
  description: string | null;
  active: boolean;
  created_at: string;
  modified_at: string;
};

export type Role = {
  role_id: string;
  role_name: string;
  role_category: string;
  description: string | null;
  active: boolean;
  role_permissions: RolePermission[];
  /** People who hold the role today (global active + club current or upcoming). */
  users_count?: number;
  /** Active permissions of the role. */
  permissions_count?: number;
  /** Latest audit event of the role (permissions or description), if any. */
  last_change?: RoleLastChange | null;
};

export type RoleLastChange = { at: string; actor_name: string | null };

export type Paginated<T> = { items: T[]; total: number; page: number; limit: number };

export type RoleHolderAssignment =
  | { kind: "global" }
  | {
      kind: "club";
      club_id: number;
      club_name: string;
      club_type_name: string | null;
      section_id: number | null;
      year_name: string | null;
      status: "active" | "pending";
    };

export type RoleHolder = {
  user_id: string;
  name: string;
  email: string | null;
  since: string | null;
  assignments: RoleHolderAssignment[];
};

export type RoleHistoryPermission = { permission_id: string; permission_name: string };

export type RoleHistoryEntry = {
  audit_log_id: string;
  at: string;
  actor: { user_id: string; name: string } | null;
  action: "CREATED" | "UPDATED" | "DELETED";
  entity_type: "role_permissions" | "roles";
  added: RoleHistoryPermission[];
  removed: RoleHistoryPermission[];
  description: { before: string | null; after: string | null } | null;
};

/** One row of `GET /admin/rbac/user-permissions`: a permission given to a person outside their roles. */
export type DirectGrant = {
  user_permission_id: string;
  user_id: string;
  user_name: string;
  email: string | null;
  permission_id: string;
  permission_name: string;
  since: string;
};

export type RolePermission = {
  role_permission_id: string;
  role_id: string;
  permission_id: string;
  active: boolean;
  permissions: {
    permission_id: string;
    permission_name: string;
    description: string | null;
  };
};

export type UserPermission = {
  user_permission_id: string;
  user_id: string;
  permission_id: string;
  active: boolean;
  created_at: string | null;
  modified_at: string | null;
  permissions: {
    permission_id: string;
    permission_name: string;
    description: string | null;
    active: boolean;
  };
};

export type UserRole = {
  user_role_id: string;
  user_id: string;
  role_id: string;
  active: boolean;
  created_at: string | null;
  modified_at: string | null;
  roles: {
    role_id: string;
    role_name: string;
    role_category: string;
    active: boolean;
  };
};

export type RbacActionState = {
  ok?: boolean;
  /** Id of the role a create action just made. */
  roleId?: string;
  error?: string;
  /** Form field the error belongs to (e.g. "role_name"), when known. */
  field?: string;
  success?: string;
};

export type CreateRoleInput = {
  role_name: string;
  description: string;
  role_category: "GLOBAL" | "CLUB";
  permission_ids?: string[];
};

export type UpdateRoleInput = {
  description?: string;
  permission_ids?: string[];
};
