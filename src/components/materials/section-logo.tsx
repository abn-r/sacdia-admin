import Image from "next/image";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { cn } from "@/lib/utils";

/**
 * Logo of one club section. Decorative: the section name is always written
 * next to it. Keeps the image shape (height fixed, width follows).
 */
export function SectionLogo({
  clubTypeName,
  size = 16,
  className,
}: {
  clubTypeName: string | null | undefined;
  size?: number;
  className?: string;
}) {
  const src = clubTypeName ? resolveClubTypeLogoSrc({ name: clubTypeName }) : null;
  if (!src) return null;
  return (
    <Image
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={cn("shrink-0 object-contain", className)}
      style={{ height: size, width: "auto" }}
    />
  );
}
