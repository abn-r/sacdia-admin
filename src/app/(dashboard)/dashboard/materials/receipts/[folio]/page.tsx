import { redirect } from "next/navigation";
import { resolveLegacyOrderLink } from "@/lib/materials/legacy-order-link";

type Params = Promise<{ folio: string }>;

/** Receipts are confirmed on the order page. */
export default async function MaterialsReceiptDetailRedirectPage({ params }: { params: Params }) {
  const { folio } = await params;
  redirect(await resolveLegacyOrderLink(decodeURIComponent(folio)));
}
