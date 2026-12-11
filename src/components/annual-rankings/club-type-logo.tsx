import Image from "next/image";

import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { cn } from "@/lib/utils";

/**
 * Official logo of a club type at its own shape: only the height is fixed and
 * the width follows the image (`object-contain`, never cropped or squashed).
 * Decorative: the type or club name always sits next to it. Renders nothing
 * when the type has no known logo.
 */
export function ClubTypeLogo({
  name,
  slug,
  height = 20,
  className,
}: {
  name: string | null | undefined;
  slug?: string | null;
  height?: number;
  className?: string;
}) {
  const src = resolveClubTypeLogoSrc({ name: name ?? null, slug: slug ?? null });
  if (!src) return null;
  return (
    <Image
      src={src}
      alt=""
      aria-hidden="true"
      width={height}
      height={height}
      className={cn("shrink-0 object-contain", className)}
      style={{ height, width: "auto" }}
    />
  );
}
