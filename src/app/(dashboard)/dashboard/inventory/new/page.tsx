import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { InventoryModal } from "@/components/inventory/inventory-modal";
import { INVENTORY_HREF, inventoryClubHref, positiveIntParam } from "@/lib/inventory/routes";
import InventoryClubPage from "../clubs/[clubId]/page";

type Search = { club?: string | string[]; section?: string | string[] };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory.club");
  return { title: t("register") };
}

/** Direct load of /inventory/new: the club page renders underneath, the form opens as the same modal. */
export default async function NewInventoryItemPage({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const clubId = positiveIntParam(search.club);
  if (clubId === null) redirect(INVENTORY_HREF);
  const sectionId = positiveIntParam(search.section);
  return (
    <>
      <InventoryClubPage
        params={Promise.resolve({ clubId: String(clubId) })}
        searchParams={Promise.resolve(sectionId !== null ? { section: String(sectionId) } : {})}
      />
      <InventoryModal searchParams={search} dismissHref={inventoryClubHref(clubId, { section: sectionId })} />
    </>
  );
}
