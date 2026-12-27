import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { InventoryModal } from "@/components/inventory/inventory-modal";
import { INVENTORY_HREF, inventoryClubHref, positiveIntParam } from "@/lib/inventory/routes";
import InventoryClubPage from "../../clubs/[clubId]/page";

type Search = { club?: string | string[]; section?: string | string[] };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory.item.form");
  return { title: t("titleEditFallback") };
}

/** Direct load of /inventory/:id/edit: the club page renders underneath, the form opens as the same modal. */
export default async function EditInventoryItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const itemId = positiveIntParam((await params).id);
  if (itemId === null) notFound();
  const search = await searchParams;
  const clubId = positiveIntParam(search.club);
  if (clubId === null) redirect(INVENTORY_HREF);
  return (
    <>
      <InventoryClubPage params={Promise.resolve({ clubId: String(clubId) })} searchParams={Promise.resolve({})} />
      <InventoryModal searchParams={search} itemId={itemId} dismissHref={inventoryClubHref(clubId)} />
    </>
  );
}
