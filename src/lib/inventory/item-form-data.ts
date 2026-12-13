import {
  getInventoryClubOverview,
  listInventoryCategories,
  type InstanceType,
  type InventoryCategory,
  type InventoryClubOverview,
  type InventoryItem,
  type InventoryOverviewSection,
} from "@/lib/api/inventory";
import { normalizeInventoryCategories } from "@/lib/inventory/categories";
import { clubTypeIdToInstanceType } from "@/lib/inventory/club-sections";
import { normalizeInventoryItem } from "@/lib/inventory/normalize-item";
import { positiveIntParam } from "@/lib/inventory/routes";

type SearchValue = string | string[] | undefined;

export type InventoryItemFormData =
  | { kind: "ok"; overview: InventoryClubOverview; section: InventoryOverviewSection; instanceType: InstanceType; categories: InventoryCategory[]; item: InventoryItem | null }
  /** The club page says why: the actor may not do it. */
  | { kind: "forbidden"; overview: InventoryClubOverview }
  /** Unknown club, section or item: back to the club page (or the landing). */
  | { kind: "missing"; clubId: number | null };

/**
 * Data of the new / edit item modal, shared by the intercepted and the direct
 * route. Who may write comes from the club overview (I2 `viewer`), so the
 * modal agrees with the page underneath.
 */
export async function loadInventoryItemFormData(args: {
  searchParams: { club?: SearchValue; section?: SearchValue };
  itemId?: number;
}): Promise<InventoryItemFormData> {
  const clubId = positiveIntParam(args.searchParams.club);
  if (clubId === null) return { kind: "missing", clubId: null };
  const isEdit = args.itemId !== undefined;

  const [overviewResult, categoriesResult] = await Promise.allSettled([
    getInventoryClubOverview(clubId),
    listInventoryCategories(),
  ]);
  if (overviewResult.status === "rejected") return { kind: "missing", clubId };
  const overview = overviewResult.value;
  if (isEdit ? !overview.viewer.can_update : !overview.viewer.can_create) return { kind: "forbidden", overview };

  let section: InventoryOverviewSection | undefined;
  let item: InventoryItem | null = null;
  if (isEdit) {
    for (const candidate of overview.sections) {
      const found = candidate.items.find((i) => i.inventory_id === args.itemId);
      if (found) {
        section = candidate;
        item = normalizeInventoryItem(found as unknown as Record<string, unknown>);
        break;
      }
    }
  } else {
    const sectionId = positiveIntParam(args.searchParams.section);
    section =
      sectionId !== null
        ? overview.sections.find((s) => s.club_section_id === sectionId)
        : overview.sections.length === 1
          ? overview.sections[0]
          : undefined;
  }
  if (!section) return { kind: "missing", clubId };

  return {
    kind: "ok",
    overview,
    section,
    instanceType: clubTypeIdToInstanceType(section.club_type_id),
    categories: normalizeInventoryCategories(categoriesResult.status === "fulfilled" ? categoriesResult.value : []),
    item,
  };
}
