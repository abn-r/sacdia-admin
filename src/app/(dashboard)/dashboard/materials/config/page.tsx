import { redirect } from "next/navigation";
import { legacyCollectionHref } from "@/lib/materials/routes";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Legacy route: the collection account and the delivery live in «Cobro y entrega». */
export default async function MaterialsConfigRedirectPage({ searchParams }: { searchParams: SearchParams }) {
  redirect(legacyCollectionHref(await searchParams));
}
