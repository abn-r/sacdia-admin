import { redirect } from "next/navigation";
import { legacyCollectionHref } from "@/lib/materials/routes";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Old Campo local page: «Cobro y entrega» replaces it. */
export default async function LocalFieldConfigRedirectPage({ searchParams }: { searchParams: SearchParams }) {
  redirect(legacyCollectionHref(await searchParams));
}
