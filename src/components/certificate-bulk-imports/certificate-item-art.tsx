import { FileText } from "lucide-react";
import { CatalogThumbnail } from "@/components/shared/catalog-thumbnail";
import { resolveClassLogoSrc } from "@/lib/classes/class-logo";
import type { CertificateBulkImportSummaryItem } from "@/lib/api/certificate-bulk-imports";

/**
 * Honor badge or class logo, in its own shape inside a square box: it is
 * contained, never squashed or cropped. Decorative: the title is written next to it.
 */
export function CertificateItemArt({
  item,
  size = 40,
}: {
  item: Pick<CertificateBulkImportSummaryItem, "item_type" | "honor" | "class">;
  size?: number;
}) {
  const src =
    item.item_type === "HONOR"
      ? item.honor?.honor_image
      : resolveClassLogoSrc(item.class?.asset_code, item.class?.name);
  return (
    <CatalogThumbnail
      src={src}
      size={size}
      fit="contain"
      fallback={
        <span aria-hidden="true" className="flex size-full items-center justify-center text-muted-foreground">
          <FileText className="size-1/2" />
        </span>
      }
    />
  );
}
