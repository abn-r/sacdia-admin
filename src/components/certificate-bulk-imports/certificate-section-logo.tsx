"use client";

import { SectionLogo } from "@/components/materials/section-logo";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * Logo of the member's club section with the section name in a tooltip (and in
 * screen-reader text). The logo keeps its shape; nothing is drawn when the
 * type has no official logo.
 */
export function CertificateSectionLogo({
  clubTypeName,
  size = 24,
}: {
  clubTypeName: string | null | undefined;
  size?: number;
}) {
  if (!clubTypeName) return null;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex shrink-0 cursor-default items-center">
            <SectionLogo clubTypeName={clubTypeName} size={size} className="max-w-none" />
            <span className="sr-only">{clubTypeName}</span>
          </span>
        </TooltipTrigger>
        <TooltipContent>{clubTypeName}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
