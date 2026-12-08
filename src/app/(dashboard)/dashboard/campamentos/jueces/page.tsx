import { redirect } from "next/navigation";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Judges no longer have their own screen: they live in the camporee detail
 * (Puntuación tab). Old links (`?scope=&camporeeId=`) land on that camporee.
 */
export default async function CampamentosJudgesRedirect({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const raw = await searchParams;
  const id = typeof raw.camporeeId === "string" ? Number.parseInt(raw.camporeeId, 10) : NaN;
  if (Number.isFinite(id) && id > 0) {
    const base = raw.scope === "union" ? "/dashboard/campamentos/union" : "/dashboard/campamentos";
    redirect(`${base}/${id}?tab=puntuacion`);
  }
  redirect("/dashboard/campamentos");
}
