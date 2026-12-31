"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { cn } from "@/lib/utils";

/**
 * Fixed order of the section logos. A club that lacks a section keeps its
 * empty slot so the logos line up from one table row to the next.
 */
export const SECTION_LOGO_SLOTS = [
  { id: "adventurers", src: "/img/logos-secciones/aventureros.png" },
  { id: "pathfinders", src: "/img/logos-secciones/conquistadores.png" },
  { id: "master_guides", src: "/img/logos-secciones/guias-mayores.png" },
] as const;

export type SectionLogoSlotId = (typeof SECTION_LOGO_SLOTS)[number]["id"];

/** Minimal section shape this component needs (a subset of `FinanceOverviewSection`). */
export type ClubSectionLogoInput = {
  club_type_name: string;
  active?: boolean;
};

export type SectionLogoSlot = {
  id: SectionLogoSlotId;
  src: string;
  /** Name of the club type, null when the club has no section of this type. */
  name: string | null;
  /** True when at least one section of this type is active. */
  active: boolean;
};

/**
 * Maps a club's sections onto the three fixed slots. Sections whose type has no
 * official logo are left out here (they still count for the screen-reader text).
 */
export function mapSectionsToSlots(
  sections: ReadonlyArray<ClubSectionLogoInput>,
): SectionLogoSlot[] {
  return SECTION_LOGO_SLOTS.map((slot) => {
    const matches = sections.filter(
      (section) =>
        resolveClubTypeLogoSrc({ name: section.club_type_name }) === slot.src,
    );
    if (matches.length === 0) {
      return { ...slot, name: null, active: false };
    }
    const lead = matches.find((m) => m.active !== false) ?? matches[0];
    return {
      ...slot,
      name: lead.club_type_name,
      active: matches.some((m) => m.active !== false),
    };
  });
}

interface ClubSectionsLogosProps {
  sections: ReadonlyArray<ClubSectionLogoInput>;
  /** Logo height in px; the width follows the image (never squared or cropped). */
  size?: number;
  /** Keep the empty slots of missing sections (table column) or drop them (inline). */
  fixedSlots?: boolean;
  className?: string;
}

/**
 * One logo per section of a club, with the section name in a tooltip and in
 * screen-reader text. Needs a `TooltipProvider` above it (one per table).
 * The logos are not tab stops: the same names are in the `sr-only` text.
 */
export function ClubSectionsLogos({
  sections,
  size = 18,
  fixedSlots = true,
  className,
}: ClubSectionsLogosProps) {
  const t = useTranslations("finances.overview.list");
  const slots = mapSectionsToSlots(sections);
  // Slot box a little wider than the tallest logo so every logo keeps its own shape.
  const slotWidth = Math.round(size * 1.2);

  const spoken = sections
    .map((section) =>
      section.active === false
        ? t("sectionInactive", { name: section.club_type_name })
        : section.club_type_name,
    )
    .join(", ");

  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1", className)}>
      <span className="sr-only">
        {sections.length > 0 ? t("sectionsLabel", { names: spoken }) : t("noSections")}
      </span>
      {slots.map((slot) => {
        if (slot.name === null) {
          return fixedSlots ? (
            <span
              key={slot.id}
              aria-hidden="true"
              data-section-slot={slot.id}
              data-empty="true"
              className="inline-block shrink-0"
              style={{ width: slotWidth, height: size }}
            />
          ) : null;
        }
        const label = slot.active
          ? slot.name
          : t("sectionInactive", { name: slot.name });
        return (
          <Tooltip key={slot.id}>
            <TooltipTrigger asChild>
              <span
                aria-hidden="true"
                data-section-slot={slot.id}
                data-active={slot.active ? "true" : "false"}
                className={cn(
                  "inline-flex shrink-0 cursor-default items-center justify-center",
                  !slot.active && "opacity-40",
                )}
                style={{ width: slotWidth, height: size }}
              >
                <Image
                  src={slot.src}
                  alt=""
                  width={size}
                  height={size}
                  className="object-contain"
                  style={{ height: size, width: "auto" }}
                />
              </span>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>
        );
      })}
    </span>
  );
}
