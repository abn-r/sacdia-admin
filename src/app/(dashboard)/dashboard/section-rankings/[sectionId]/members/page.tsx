import { redirect } from "next/navigation";

/** The per-member view is gone: member progress lives in Unidades. */
export default function SectionMembersRedirect() {
  redirect("/dashboard/annual-folders/rankings?tab=sections");
}
