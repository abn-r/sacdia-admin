import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SearchX } from "lucide-react";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { MATERIALS_ORDERS_HREF } from "@/lib/materials/routes";

/** A link that is not an order id (or an order outside the reach). */
export default async function MaterialOrderNotFound() {
  const t = await getTranslations("materials.order.notFound");
  return (
    <ErrorState
      kind="notFound"
      icon={SearchX}
      title={t("title")}
      actions={
        <Button asChild variant="outline">
          <Link href={MATERIALS_ORDERS_HREF}>{t("back")}</Link>
        </Button>
      }
    />
  );
}
