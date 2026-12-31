import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { IntlWrapper } from "@/components/requests/test-intl";
import { SidebarInsightsProvider } from "@/app/(dashboard)/dashboard/_components/sidebar/sidebar-insights-context";
import type { SidebarInsights } from "@/lib/dashboard/sidebar-insights";
import { QueueFinding } from "./queue-finding";

function renderFinding(insights: SidebarInsights, props: Partial<Parameters<typeof QueueFinding>[0]> = {}) {
  return render(
    <IntlWrapper>
      <SidebarInsightsProvider value={insights}>
        <QueueFinding pending={2} late={1} slaDays={14} {...props} />
      </SidebarInsightsProvider>
    </IntlWrapper>,
  );
}

afterEach(cleanup);

describe("QueueFinding", () => {
  it("names the actor's territory", () => {
    renderFinding({ scopeName: "Campo Valle Alto", counts: {} });
    expect(screen.getByText(/en Campo Valle Alto/)).toBeTruthy();
    expect(screen.getByText("1 atrasada")).toBeTruthy();
  });

  it("names no place when the actor sees everything", () => {
    const { container } = renderFinding({ scopeName: "Todos", scopeIsGlobal: true, counts: {} });
    expect(container.textContent).toBe("2 pendientes · 1 atrasada · plazo de 14 días");
  });

  it("prefers the section the page passes over the territory", () => {
    renderFinding({ scopeName: "Todos", scopeIsGlobal: true, counts: {} }, { scopeName: "Club Orión · Aventureros" });
    expect(screen.getByText(/en Club Orión · Aventureros/)).toBeTruthy();
  });
});
