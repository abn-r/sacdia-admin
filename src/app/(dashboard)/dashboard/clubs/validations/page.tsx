import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ValidationsClient } from "@/components/clubs/validations/validations-client";
import type { ClubTypeOption } from "@/components/clubs/validations/queue-filters";
import { availableClassesTabs, resolveClassesTab } from "@/components/clubs/validations/queue-model";
import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { listClubTypes, type ClubType } from "@/lib/api/catalogs";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const BASE_PATH = "/dashboard/clubs/validations";

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("queues.classes");
  return { title: t("title") };
}

/** Club types for the filter; without them the filter just does not show. */
async function loadClubTypes(): Promise<ClubTypeOption[]> {
  try {
    const payload: unknown = await listClubTypes();
    const list: ClubType[] = Array.isArray(payload)
      ? (payload as ClubType[])
      : Array.isArray((payload as { data?: unknown } | null)?.data)
        ? ((payload as { data: ClubType[] }).data)
        : [];
    return list.map((type) => ({ id: type.club_type_id, name: type.name }));
  } catch {
    return [];
  }
}

export default async function ClubsValidationsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const user = await requireAdminUser();
  const raw = await searchParams;

  const access = {
    queue: canViewScreen(user, "validations-investitures"),
    proposals: canViewScreen(user, "honor-instructor-proposals"),
  };
  const tabs = availableClassesTabs(access);
  if (tabs.length === 0) return <PageAccessForbidden />;

  const rawTab = first(raw.tab);
  // Bulk certificate imports left this page; old links go to their own queue.
  if (rawTab === "certificates") redirect("/dashboard/certificate-bulk-imports");

  // Keep the URL canonical: the old values (pending, evidence, history, sections…) map to the new tabs.
  if (rawTab !== undefined && rawTab !== resolveClassesTab(rawTab, tabs)) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(raw)) {
      const single = first(value);
      if (key !== "tab" && key !== "type" && single !== undefined) params.set(key, single);
    }
    const tab = resolveClassesTab(rawTab, tabs);
    if (tab !== tabs[0]) params.set("tab", tab);
    const query = params.toString();
    redirect(query ? `${BASE_PATH}?${query}` : BASE_PATH);
  }

  return <ValidationsClient access={access} clubTypes={await loadClubTypes()} />;
}
