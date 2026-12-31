import { listOrdersV2 } from "@/lib/api/materials";
import { isUuid } from "@/lib/materials/order-state";
import { materialOrderHref, materialOrdersHref } from "@/lib/materials/routes";

/**
 * Where an old order link (`/request/{folio|uuid}`, `/receipts/{folio|uuid}`)
 * lands: a UUID opens the order; a folio is searched inside the actor's reach
 * and opens the order when exactly one matches, else the list with that search.
 */
export async function resolveLegacyOrderLink(identifier: string): Promise<string> {
  const value = identifier.trim();
  if (isUuid(value)) return materialOrderHref(value);
  const fallback = materialOrdersHref({ tab: "closed", q: value });
  if (!value) return materialOrdersHref();
  try {
    const result = await listOrdersV2({ q: value, page: 1, pageSize: 2 });
    const exact = result.data.filter((row) => row.folio_referencia === value);
    if (exact.length === 1) return materialOrderHref(exact[0]!.id);
    if (result.data.length === 1 && result.total === 1) return materialOrderHref(result.data[0]!.id);
  } catch {
    // A failed lookup still lands on the list with the search.
  }
  return fallback;
}
