import { redirect } from "next/navigation";

const KEPT = ["year_id", "club_type_id", "union_id", "local_field_id"] as const;

/**
 * Sections now live in the Secciones tab of «Progreso anual». Territory and
 * filters carry over; `club_id` does not (the tab lists every club).
 */
export default async function SectionRankingsRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params = new URLSearchParams({ tab: "sections" });
  for (const key of KEPT) {
    const value = raw[key];
    const first = Array.isArray(value) ? value[0] : value;
    if (first) params.set(key, first);
  }
  redirect(`/dashboard/annual-folders/rankings?${params.toString()}`);
}
