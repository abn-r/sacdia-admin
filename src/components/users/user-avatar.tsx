"use client";

import { useState } from "react";
import Image from "next/image";
import { shouldOptimizeImage } from "@/lib/images/optimizable-image";
import { cn } from "@/lib/utils";

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  email?: string | null;
  size?: number;
  className?: string;
  priority?: boolean;
}

function getInitials(name?: string | null, email?: string | null): string {
  if (name) return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  return (email?.[0] ?? "?").toUpperCase();
}

export function UserAvatar({ src, name, email, size = 40, className, priority }: UserAvatarProps) {
  // Remembers which URL failed: photo links expire, and a renewed one must load.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = !!src && failedSrc !== src;
  const initials = getInitials(name, email);

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {showImage ? (
        <Image
          src={src}
          alt={name ?? email ?? "Usuario"}
          fill
          unoptimized={!shouldOptimizeImage(src)}
          sizes={`${size}px`}
          className="object-cover"
          onError={() => setFailedSrc(src)}
          priority={priority}
          loading={priority ? "eager" : undefined}
        />
      ) : (
        <span
          className="select-none font-medium text-muted-foreground"
          style={{ fontSize: Math.round(size * 0.36) }}
        >
          {initials}
        </span>
      )}
    </div>
  );
}
