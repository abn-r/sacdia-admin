import { notFound } from "next/navigation";
import { InventoryModal } from "@/components/inventory/inventory-modal";
import { positiveIntParam } from "@/lib/inventory/routes";

export default async function EditInventoryItemModal({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ club?: string | string[]; section?: string | string[] }>;
}) {
  const itemId = positiveIntParam((await params).id);
  if (itemId === null) notFound();
  return <InventoryModal searchParams={await searchParams} itemId={itemId} />;
}
