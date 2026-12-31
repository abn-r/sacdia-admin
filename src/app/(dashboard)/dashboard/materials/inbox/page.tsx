import { redirect } from "next/navigation";
import { legacyInboxParams } from "@/lib/materials/order-state";
import { materialOrdersHref } from "@/lib/materials/routes";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(raw: string | string[] | undefined): string | undefined {
  return Array.isArray(raw) ? raw[0] : raw;
}

/** The old queue became «Pedidos»: each old tab maps to a tab (and step) of the new list. */
export default async function MaterialsInboxRedirectPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const { tab, step } = legacyInboxParams(first(raw["tab"]));
  const closed = tab === "closed" ? first(raw["closed"]) : undefined;
  redirect(
    materialOrdersHref({
      ...(tab ? { tab } : {}),
      ...(step ? { step } : {}),
      ...(closed === "entregada" || closed === "cancelada" ? { closed } : {}),
      ...(first(raw["q"]) ? { q: first(raw["q"]) } : {}),
    }),
  );
}
