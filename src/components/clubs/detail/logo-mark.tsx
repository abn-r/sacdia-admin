import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * A section logo or class insignia at its own shape: never cropped into a
 * circle or stretched, only scaled to fit the box. Decorative: the name
 * beside it carries the meaning.
 */
export function LogoMark({
  src,
  size,
  className,
}: {
  src: string | null;
  size: number;
  className?: string;
}) {
  if (!src) return null;
  return (
    <Image
      src={src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={cn("shrink-0 object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}
