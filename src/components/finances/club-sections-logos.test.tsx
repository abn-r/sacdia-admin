import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../messages/es.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  ClubSectionsLogos,
  mapSectionsToSlots,
  type ClubSectionLogoInput,
} from "./club-sections-logos";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(cleanup);

function renderLogos(
  sections: ClubSectionLogoInput[],
  props: Partial<React.ComponentProps<typeof ClubSectionsLogos>> = {},
) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <TooltipProvider delayDuration={0}>
        <ClubSectionsLogos sections={sections} {...props} />
      </TooltipProvider>
    </NextIntlClientProvider>,
  );
}

const slot = (id: string) =>
  document.querySelector<HTMLElement>(`[data-section-slot="${id}"]`);

describe("mapSectionsToSlots", () => {
  it("keeps Aventureros, Conquistadores, Guías Mayores in that order whatever the input order", () => {
    const slots = mapSectionsToSlots([
      { club_type_name: "Guías Mayores" },
      { club_type_name: "Aventureros" },
    ]);

    expect(slots.map((s) => [s.id, s.name])).toEqual([
      ["adventurers", "Aventureros"],
      ["pathfinders", null],
      ["master_guides", "Guías Mayores"],
    ]);
  });

  it("is active when any section of the type is active, and ignores types without a logo", () => {
    const slots = mapSectionsToSlots([
      { club_type_name: "Conquistadores", active: false },
      { club_type_name: "Conquistadores", active: true },
      { club_type_name: "Club de ajedrez", active: true },
    ]);

    expect(slots[1]).toMatchObject({ name: "Conquistadores", active: true });
    expect(slots.filter((s) => s.name !== null)).toHaveLength(1);
  });
});

describe("ClubSectionsLogos", () => {
  it("leaves the slot of a missing section empty so logos stay aligned between rows", () => {
    renderLogos([{ club_type_name: "Aventureros" }, { club_type_name: "Guías Mayores" }]);

    expect(slot("adventurers")?.dataset.empty).toBeUndefined();
    expect(slot("pathfinders")?.dataset.empty).toBe("true");
    expect(slot("pathfinders")?.querySelector("img")).toBeNull();
    expect(slot("master_guides")?.querySelector("img")).not.toBeNull();
    // Same box width for empty and filled slots: that is what aligns the column.
    expect(slot("pathfinders")?.style.width).toBe(slot("adventurers")?.style.width);
  });

  it("drops the empty slots when fixed slots are off", () => {
    renderLogos([{ club_type_name: "Conquistadores" }], { fixedSlots: false });

    expect(slot("adventurers")).toBeNull();
    expect(slot("master_guides")).toBeNull();
    expect(slot("pathfinders")).not.toBeNull();
  });

  it("names the sections for screen readers and keeps logos out of the tab order", () => {
    renderLogos([
      { club_type_name: "Aventureros" },
      { club_type_name: "Conquistadores", active: false },
    ]);

    expect(
      screen.getByText("Secciones: Aventureros, Conquistadores (inactiva)"),
    ).toHaveClass("sr-only");
    expect(slot("adventurers")).toHaveAttribute("aria-hidden", "true");
    expect(slot("adventurers")).not.toHaveAttribute("tabindex");
    expect(slot("adventurers")?.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("says there are no sections when the club has none", () => {
    renderLogos([]);

    expect(screen.getByText("Sin secciones")).toHaveClass("sr-only");
  });

  it("shows the section name in a tooltip, saying so when the section is inactive", async () => {
    renderLogos([
      { club_type_name: "Aventureros" },
      { club_type_name: "Conquistadores", active: false },
    ]);

    fireEvent.focus(slot("adventurers")!);
    expect((await screen.findAllByText("Aventureros")).length).toBeGreaterThan(0);

    fireEvent.pointerMove(slot("pathfinders")!);
    fireEvent.focus(slot("pathfinders")!);
    expect((await screen.findAllByText("Conquistadores (inactiva)")).length).toBeGreaterThan(0);
  });

  it("dims an inactive section instead of hiding it", () => {
    renderLogos([{ club_type_name: "Conquistadores", active: false }]);

    expect(slot("pathfinders")).toHaveAttribute("data-active", "false");
    expect(slot("pathfinders")?.className).toContain("opacity-40");
  });

  it("only fixes the height of the image: width follows the picture, never squared or cropped", () => {
    renderLogos([{ club_type_name: "Guías Mayores" }], { size: 18 });

    const image = slot("master_guides")!.querySelector("img")!;
    expect(image.style.height).toBe("18px");
    expect(image.style.width).toBe("auto");
    expect(image.className).toContain("object-contain");
    expect(image.className).not.toContain("object-cover");
  });
});
