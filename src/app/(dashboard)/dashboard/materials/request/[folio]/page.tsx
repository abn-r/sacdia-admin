import { redirect } from "next/navigation";
import { resolveLegacyOrderLink } from "@/lib/materials/legacy-order-link";

type Params = Promise<{ folio: string }>;

/** The order detail moved to `/materials/orders/{uuid}`. */
export default async function MaterialsRequestRedirectPage({ params }: { params: Params }) {
  const { folio } = await params;
  redirect(await resolveLegacyOrderLink(decodeURIComponent(folio)));
}
