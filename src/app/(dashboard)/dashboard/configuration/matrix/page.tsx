import { redirect } from "next/navigation";
import { legacyMatrixHref } from "@/lib/rbac/roles-view";

/** Old matrix route (bookmarks): roles are edited inside Roles y permisos now. */
export default async function LegacyMatrixPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  redirect(legacyMatrixHref(await searchParams));
}
