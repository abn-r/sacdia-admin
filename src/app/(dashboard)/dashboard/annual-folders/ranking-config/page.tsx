import { redirect } from "next/navigation";

/** The configuration lives in the Configuración tab of «Progreso anual». */
export default async function AnnualRankingConfigRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined && key !== "tab") params.set(key, first);
  }
  params.set("tab", "config");
  redirect(`/dashboard/annual-folders/rankings?${params.toString()}`);
}
