import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { PageHeader } from "@/components/shared/page-header";
import { UrlTabs, type UrlTabItem } from "@/components/shared/url-tabs";
import { DirectGrantsTab } from "@/components/rbac/direct-grants-tab";
import { PermissionCatalogTab } from "@/components/rbac/permission-catalog-tab";
import { RolesWorkspace } from "@/components/rbac/roles-workspace";
import { errorStateFromError } from "@/lib/api/error-state";
import { ROLES_READ } from "@/lib/auth/permissions";
import { canCapability, canViewScreen, evaluateAccess, subjectFromUser } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { listPermissions, listRoles } from "@/lib/rbac/service";
import {
  buildRolesHref,
  resolveRolePane,
  resolveRolesTab,
  type RolesTab,
} from "@/lib/rbac/roles-view";
import type { Permission, Role } from "@/lib/rbac/types";

export const revalidate = 0;

type SearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.roles");
  return { title: t("title") };
}

function LoadError({ error }: { error: unknown }) {
  const { kind, detail } = errorStateFromError(error);
  return <ErrorState kind={kind} {...(detail ? { detail } : {})} retry />;
}

type Settled<T> = { ok: true; value: T } | { ok: false; error: unknown };

async function settle<T>(promise: Promise<T>): Promise<Settled<T>> {
  try {
    return { ok: true, value: await promise };
  } catch (error) {
    console.error("[RolesPage] load failed:", error);
    return { ok: false, error };
  }
}

function first(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v?.trim() || undefined;
}

/** Without `permissions:read` the catalog is what the roles themselves hold. */
function permissionsFromRoles(roles: Role[]): Permission[] {
  const map = new Map<string, Permission>();
  for (const role of roles) {
    for (const item of role.role_permissions ?? []) {
      if (item.active === false || map.has(item.permission_id)) continue;
      map.set(item.permission_id, {
        permission_id: item.permission_id,
        permission_name: item.permissions?.permission_name ?? item.permission_id,
        description: item.permissions?.description ?? null,
        active: true,
        created_at: "",
        modified_at: "",
      });
    }
  }
  return [...map.values()];
}

export default async function ConfigurationRolesPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  const user = await requireAdminUser();
  const params: SearchParams = searchParams ? await searchParams : {};

  // Each tab answers to its own permission; a missing one hides the tab.
  const subject = subjectFromUser(user);
  const canRoles = evaluateAccess(subject, { permissions: [ROLES_READ] });
  const canCatalog = canViewScreen(user, "admin-system-permissions");
  const canDirect = canCatalog && canCapability(user, "admin-system-permissions", "user_grants");

  const visible: RolesTab[] = [
    ...(canRoles ? (["roles"] as const) : []),
    ...(canDirect ? (["direct"] as const) : []),
    ...(canCatalog ? (["catalog"] as const) : []),
  ];
  const tab = resolveRolesTab(params.tab, visible);
  if (!tab) return <PageAccessForbidden />;
  const defaultTab = visible[0] ?? "roles";

  const t = await getTranslations("admin.roles");
  const canWrite = canCapability(user, "admin-system-roles", "manage");
  const canAudit = canViewScreen(user, "admin-system-audit");

  const needsRoles = canRoles || tab === "catalog";
  const rolesResult: Settled<Role[]> | null = needsRoles ? await settle(listRoles("all")) : null;
  const roles = rolesResult?.ok ? rolesResult.value : [];
  const permsResult: Settled<Permission[]> | null = canCatalog ? await settle(listPermissions()) : null;
  const permissions =
    permsResult?.ok ? permsResult.value : !canCatalog && rolesResult?.ok ? permissionsFromRoles(roles) : [];

  const tabLabels: Record<RolesTab, string> = {
    roles: t("tabs.roles"),
    direct: t("tabs.direct"),
    catalog: t("tabs.catalog"),
  };
  const tabs: UrlTabItem[] = visible.map((value) => ({
    value,
    label: tabLabels[value],
    href: buildRolesHref(value, {}, defaultTab),
    ...(value === "roles" && rolesResult?.ok ? { count: roles.length } : {}),
    ...(value === "catalog" && permsResult?.ok
      ? { count: permsResult.value.filter((item) => item.active).length }
      : {}),
  }));

  let content: React.ReactNode;
  if (tab === "roles") {
    if (!rolesResult?.ok) content = <LoadError error={rolesResult?.error} />;
    else if (!permsResult?.ok && canCatalog) content = <LoadError error={permsResult?.error} />;
    else {
      const requestedCompare = first(params.compare);
      content = (
        <>
          {!canWrite ? (
            <p role="note" className="mb-3 rounded-md bg-muted/60 px-3 py-2 text-sm">
              {t("readOnly")}
            </p>
          ) : null}
          <RolesWorkspace
            roles={roles}
            permissions={permissions}
            canWrite={canWrite}
            canAudit={canAudit}
            initialRoleId={first(params.role)}
            initialPane={resolveRolePane(params.pane)}
            {...(requestedCompare ? { initialCompareId: requestedCompare } : {})}
          />
        </>
      );
    }
  } else if (tab === "catalog") {
    if (!permsResult?.ok) content = <LoadError error={permsResult?.error} />;
    else if (!rolesResult?.ok) content = <LoadError error={rolesResult?.error} />;
    else content = <PermissionCatalogTab permissions={permsResult.value} roles={roles} />;
  } else {
    content = permsResult?.ok ? <DirectGrantsTab permissions={permsResult.value} /> : <LoadError error={permsResult?.error} />;
  }

  const actions =
    tab === "roles" && canWrite ? (
      <Button asChild>
        <Link href="/dashboard/configuration/roles/new">
          <Plus className="size-4" />
          {t("newRole")}
        </Link>
      </Button>
    ) : undefined;

  return (
    <div className="space-y-4">
      <PageHeader title={t("title")} description={t("description")} actions={actions} />
      <UrlTabs ariaLabel={t("title")} defaultValue={defaultTab} tabs={tabs} value={tab} />
      {content}
    </div>
  );
}
