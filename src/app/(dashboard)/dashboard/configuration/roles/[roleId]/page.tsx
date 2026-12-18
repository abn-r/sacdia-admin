import { redirect } from "next/navigation";
import { legacyRoleHref } from "@/lib/rbac/roles-view";

/** Old role editor route (bookmarks): the role now opens inside Roles y permisos. */
export default async function LegacyRolePage({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;
  redirect(legacyRoleHref(roleId));
}
