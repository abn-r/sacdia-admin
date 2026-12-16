import Image from "next/image";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { resolveClassLogoSrc } from "@/lib/classes/class-logo";
import { getInitials } from "@/lib/utils";
import { cn } from "@/lib/utils";

const BOX = {
  /** The class strip. */
  sm: "size-7",
  /** A person's row: 32px under 640px, 40px from there. */
  md: "size-8 sm:size-10",
} as const;

/**
 * The insignia of a class (CQ-01, AV-03, GM-01…). It keeps its own shape in a
 * square box, never cropped or squashed; without a logo it falls back to the
 * class initials. Decorative: the class name is always written next to it.
 */
export function ClassInsignia({
  className,
  size = "md",
}: {
  className: string | null | undefined;
  size?: keyof typeof BOX;
}) {
  const src = resolveClassLogoSrc(null, className);

  if (!src) {
    return (
      <Avatar aria-hidden="true" className={cn("self-start", BOX[size])}>
        <AvatarFallback className="bg-muted font-medium text-[11px] text-muted-foreground">
          {className ? getInitials(className).slice(0, 2) : "?"}
        </AvatarFallback>
      </Avatar>
    );
  }

  return (
    <span aria-hidden="true" className={cn("relative block shrink-0 self-start", BOX[size])}>
      <Image src={src} alt="" fill sizes={size === "sm" ? "28px" : "40px"} className="object-contain" />
    </span>
  );
}
