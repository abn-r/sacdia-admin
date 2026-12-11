import { redirect } from "next/navigation";

/** Old breakdown URL: the club page now lives at `/rankings/[sectionId]`. */
export default async function AnnualRankingBreakdownRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ sectionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { sectionId } = await params;
  const { year_id: yearId } = await searchParams;
  const year = Array.isArray(yearId) ? yearId[0] : yearId;
  redirect(
    `/dashboard/annual-folders/rankings/${encodeURIComponent(sectionId)}${year ? `?year_id=${encodeURIComponent(year)}` : ""}`,
  );
}
