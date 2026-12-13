import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { InventoryItemForm } from "@/components/inventory/inventory-item-form";
import { RouteFormModal } from "@/components/shared/form-modal";
import { FormModalForbidden } from "@/components/shared/form-modal-forbidden";
import { canViewScreen } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { loadInventoryItemFormData } from "@/lib/inventory/item-form-data";
import { INVENTORY_HREF, inventoryClubHref } from "@/lib/inventory/routes";

type SearchValue = string | string[] | undefined;

/** «Registrar artículo» / «Editar» as a route modal over the club page (intercepted route and direct load). */
export async function InventoryModal({
  searchParams,
  itemId,
  dismissHref,
}: {
  searchParams: { club?: SearchValue; section?: SearchValue };
  itemId?: number;
  dismissHref?: string;
}) {
  const user = await requireAdminUser();
  if (!canViewScreen(user, "club-inventory")) redirect("/dashboard");
  const t = await getTranslations("inventory.item.form");
  const isEdit = itemId !== undefined;

  const data = await loadInventoryItemFormData({ searchParams, itemId });
  if (data.kind === "missing") {
    redirect(data.clubId !== null ? inventoryClubHref(data.clubId) : INVENTORY_HREF);
  }
  if (data.kind === "forbidden") {
    const club = data.overview.club.name;
    return (
      <FormModalForbidden
        title={isEdit ? t("titleEditFallback") : t("titleNew", { club })}
        dismissHref={dismissHref}
      />
    );
  }

  const { overview, section, item } = data;
  const listHref = inventoryClubHref(overview.club.club_id, { section: section.club_section_id });

  return (
    <RouteFormModal
      title={item ? t("titleEdit", { name: item.name }) : t("titleNew", { club: overview.club.name })}
      description={t("where", { club: overview.club.name, section: section.club_type_name })}
      dismissHref={dismissHref}
    >
      <InventoryItemForm
        clubId={section.club_section_id}
        instanceType={data.instanceType}
        sectionName={section.club_type_name}
        categories={data.categories}
        item={item}
        listHref={listHref}
      />
    </RouteFormModal>
  );
}
