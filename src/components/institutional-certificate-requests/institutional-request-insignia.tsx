import Image from "next/image";
import { resolveClassLogoSrc } from "@/lib/classes/class-logo";
import { cn } from "@/lib/utils";

/**
 * Class insignia (GM-02, GM-03) in a square box with a fixed side. The image
 * keeps its own shape (`object-contain`): never cropped or squashed. The class
 * name is its accessible name and its tooltip.
 */
export function InstitutionalRequestInsignia({
  assetCode,
  label,
  size = 28,
  className,
}: {
  assetCode?: string | null;
  /** Name of the class. */
  label: string;
  /** Side of the box in px. */
  size?: number;
  className?: string;
}) {
  const src = resolveClassLogoSrc(assetCode, label);
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      style={{ width: size, height: size }}
      className={cn("relative block shrink-0", className)}
    >
      {src ? (
        <Image src={src} alt="" fill sizes={`${size}px`} className="object-contain" />
      ) : (
        <span
          aria-hidden="true"
          className="flex size-full items-center justify-center rounded-md bg-muted font-medium text-2xs text-muted-foreground"
        >
          {assetCode ?? label.slice(0, 2)}
        </span>
      )}
    </span>
  );
}
