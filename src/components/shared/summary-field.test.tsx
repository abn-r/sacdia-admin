import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BarLegend, StackedBar, SummaryField } from "./summary-field";

describe("StackedBar", () => {
  it("is an image whose name states the numbers and skips empty segments", () => {
    const { container } = render(
      <StackedBar
        ariaLabel="57 de 85 clubes con reconocimiento"
        segments={[
          { key: "diamante", label: "Diamante", value: 4, tone: "ramp-1" },
          { key: "oro", label: "Oro", value: 0, tone: "ramp-2" },
          { key: "none", label: "Sin reconocimiento", value: 14, tone: "none" },
        ]}
      />,
    );

    expect(screen.getByRole("img", { name: "57 de 85 clubes con reconocimiento" })).toBeInTheDocument();
    const drawn = container.querySelectorAll("[data-tone]");
    expect(drawn).toHaveLength(2);
    expect((drawn[0] as HTMLElement).style.width).toBe("22.22%");
  });

  it("leaves the rest of the total as empty rail", () => {
    const { container } = render(
      <StackedBar ariaLabel="801 de 1,000 pts" total={1000} segments={[{ key: "pts", label: "Puntos", value: 801, tone: "ramp-2" }]} />,
    );
    expect((container.querySelector("[data-tone]") as HTMLElement).style.width).toBe("80.1%");
  });
});

describe("BarLegend", () => {
  it("shows label and value per item and stays out of the accessibility tree", () => {
    const { container } = render(
      <BarLegend
        items={[
          { key: "a", label: "Plata", value: 19, tone: "ramp-3" },
          { key: "b", label: "Sin carpeta evaluada", value: 14, tone: "track" },
        ]}
      />,
    );
    const list = container.querySelector("ul");
    expect(list).toHaveAttribute("aria-hidden", "true");
    expect(within(list as HTMLElement).getByText("Plata")).toBeInTheDocument();
    expect(within(list as HTMLElement).getByText("14")).toBeInTheDocument();
  });
});

describe("SummaryField", () => {
  it("renders title, lead, aside and foot", () => {
    render(
      <SummaryField
        title="Conquistadores en Unión Cordillera"
        meta="2026 · 5 campos"
        lead={{ value: "57 de 85", text: "clubes con reconocimiento" }}
        aside={{ title: "Cerca del siguiente", children: <p>Club Getsemaní</p> }}
        foot="14 clubes sin carpeta evaluada"
      />,
    );

    expect(screen.getByRole("heading", { level: 2, name: "Conquistadores en Unión Cordillera" })).toBeInTheDocument();
    expect(screen.getByText("57 de 85")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Cerca del siguiente" })).toBeInTheDocument();
    expect(screen.getByText("14 clubes sin carpeta evaluada")).toBeInTheDocument();
  });

  it("drops the aside in the single variant", () => {
    render(
      <SummaryField variant="single" title="Avance" aside={{ title: "Aparte", children: null }} />,
    );
    expect(screen.queryByText("Aparte")).not.toBeInTheDocument();
  });

  it("stretches to its cell only when asked, keeping the foot at the bottom", () => {
    const { container, rerender } = render(<SummaryField title="Por atender" foot="Pie" />);
    expect(container.querySelector("section")).not.toHaveClass("h-full");

    rerender(<SummaryField stretch title="Por atender" foot="Pie" />);
    expect(container.querySelector("section")).toHaveClass("flex", "h-full", "flex-col");
  });
});
