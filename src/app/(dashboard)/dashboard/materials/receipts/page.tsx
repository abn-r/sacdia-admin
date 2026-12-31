import { redirect } from "next/navigation";
import { materialOrdersHref } from "@/lib/materials/routes";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Comprobantes is the «Confirmar comprobante» step of «Te toca». */
export default async function MaterialsReceiptsRedirectPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const q = raw["q"];
  redirect(
    materialOrdersHref({ tab: "todo", step: "receipt", ...(typeof q === "string" && q ? { q } : {}) }),
  );
}
