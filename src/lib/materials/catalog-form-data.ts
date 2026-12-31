import { getInventoryProduct, listCategoriesAdminV2, listInventoryV2 } from "@/lib/api/materials";
import type { AuthUser } from "@/lib/auth/types";
import { listLocalFieldsForTerritory } from "@/lib/auth/territory-scope";
import {
  canPickLocalField,
  resolveUserLocalField,
  toLocalFieldOptions,
} from "@/lib/auth/user-local-field";
import type {
  LocalFieldOption,
  MaterialCategory,
  MaterialCategoryAdminV2,
  MaterialInventoryProduct,
} from "@/lib/types/materials";

export type ProductFormData = {
  categories: MaterialCategory[];
  /** Empty when the actor is bound to one local field (the picker is hidden). */
  localFields: LocalFieldOption[];
  actorLocalFieldId: number | null;
  /** Present for edit (C2), `null` for create. */
  product: MaterialInventoryProduct | null;
};

/**
 * Who may write the catalog comes from the API (C1 `viewer.can_operate`),
 * never from the bare permission. A failed read counts as «cannot».
 */
async function apiSaysCanOperate(): Promise<boolean> {
  try {
    const list = await listInventoryV2({ pageSize: 1, active: "all" });
    return list.viewer.can_operate;
  } catch {
    return false;
  }
}

/** `null` = the API says this actor cannot operate, or the product is not in reach. */
export async function loadProductFormData(
  user: AuthUser,
  productId?: string,
): Promise<ProductFormData | null> {
  const scope = resolveUserLocalField(user);
  const [canOperate, categories, fields, product] = await Promise.all([
    apiSaysCanOperate(),
    listCategoriesAdminV2().catch(() => [] as MaterialCategoryAdminV2[]),
    canPickLocalField(scope) ? listLocalFieldsForTerritory(user).catch(() => []) : Promise.resolve([]),
    productId ? getInventoryProduct(productId).catch(() => null) : Promise.resolve(null),
  ]);

  if (!canOperate) return null;
  if (productId && !product) return null;

  return {
    categories: categories.filter((c) => c.active),
    localFields: canPickLocalField(scope) ? toLocalFieldOptions(fields) : [],
    actorLocalFieldId: scope.scope === "single" ? scope.localFieldId : null,
    product,
  };
}

export type CategoryFormData = { categoria: MaterialCategoryAdminV2 | null };

/**
 * `null` = the actor cannot operate, the category does not exist, or C8 says
 * `can_edit: false` (another field uses it).
 */
export async function loadCategoryFormData(
  _user: AuthUser,
  categoryId?: string,
): Promise<CategoryFormData | null> {
  const [canOperate, all] = await Promise.all([
    apiSaysCanOperate(),
    categoryId ? listCategoriesAdminV2().catch(() => null) : Promise.resolve([] as MaterialCategoryAdminV2[]),
  ]);
  if (!canOperate) return null;
  if (!categoryId) return { categoria: null };
  const categoria = all?.find((c) => c.id === categoryId) ?? null;
  if (!categoria || categoria.can_edit === false) return null;
  return { categoria };
}
