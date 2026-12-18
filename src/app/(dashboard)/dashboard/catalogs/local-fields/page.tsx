import { redirect } from "next/navigation";

import { legacyTerritoryHref } from "@/lib/catalogs/territory/legacy-redirect";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** The four territory levels now live on one page of columns. */
export default async function LocalFieldsRedirectPage({ searchParams }: PageProps) {
  redirect(legacyTerritoryHref(await searchParams));
}
