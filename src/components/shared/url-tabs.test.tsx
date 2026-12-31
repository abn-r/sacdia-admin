import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { mockTabRowLayout } from "@/hooks/testing/mock-tab-row-layout";

const replace = vi.fn();
let search = "club=3&tab=pending";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/dashboard/x",
  useSearchParams: () => new URLSearchParams(search),
}));

import { UrlTabs } from "./url-tabs";

const tabs = [
  { value: "all", label: "Todas", count: 5 },
  { value: "pending", label: "Pendientes", count: 2 },
];

describe("UrlTabs", () => {
  afterEach(() => {
    cleanup();
    replace.mockClear();
    search = "club=3&tab=pending";
  });

  it("marks the tab from the URL as selected and shows counts", () => {
    render(<UrlTabs tabs={tabs} defaultValue="all" />);
    expect(screen.getByRole("tab", { name: /Pendientes/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /Todas/ })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  it("falls back to default when param is missing", () => {
    search = "";
    render(<UrlTabs tabs={tabs} defaultValue="all" />);
    expect(screen.getByRole("tab", { name: /Todas/ })).toHaveAttribute("aria-selected", "true");
  });

  it("replaces the URL keeping other params without scrolling", () => {
    search = "club=3";
    render(<UrlTabs tabs={tabs} defaultValue="all" />);
    fireEvent.click(screen.getByRole("tab", { name: /Pendientes/ }));
    expect(replace).toHaveBeenCalledWith("/dashboard/x?club=3&tab=pending", { scroll: false });
  });

  describe("on a row wider than its container", () => {
    const overflowTabs = [
      { value: "pending", label: "Por decidir", count: 8 },
      { value: "member", label: "Con el miembro", count: 3 },
      { value: "done", label: "Terminadas", count: 5 },
    ];
    // jsdom has no layout: the tablist is 200px wide and each tab 120px.
    let restoreLayout: () => void;
    beforeEach(() => {
      restoreLayout = mockTabRowLayout();
    });

    afterEach(() => {
      restoreLayout();
      vi.unstubAllGlobals();
    });

    it("fades the clipped end so the last tab reads as more", () => {
      search = "";
      render(<UrlTabs tabs={overflowTabs} defaultValue="pending" />);
      const list = screen.getByRole("tablist");
      expect(list).toHaveAttribute("data-overflow-end");
      expect(list).not.toHaveAttribute("data-overflow-start");
      expect(list.style.maskImage).toContain("linear-gradient");
    });

    it("scrolls the active tab clear of the faded edge", () => {
      search = "tab=done";
      render(<UrlTabs tabs={overflowTabs} defaultValue="pending" />);
      // "Terminadas" spans 244–364px; it must end 24px before the 200px edge.
      expect(screen.getByRole("tablist").scrollLeft).toBe(364 + 24 - 200);
    });

    it("reveals the active tab again when the tabs resize", () => {
      const callbacks: ResizeObserverCallback[] = [];
      vi.stubGlobal(
        "ResizeObserver",
        class {
          constructor(callback: ResizeObserverCallback) {
            callbacks.push(callback);
          }
          observe() {}
          disconnect() {}
        },
      );
      search = "tab=done";
      render(<UrlTabs tabs={overflowTabs} defaultValue="pending" />);
      const list = screen.getByRole("tablist");
      list.scrollLeft = 0;
      callbacks.forEach((callback) => callback([], {} as ResizeObserver));
      expect(list.scrollLeft).toBe(364 + 24 - 200);
    });

    it("keeps the row at the start when the first tab is active", () => {
      search = "";
      render(<UrlTabs tabs={overflowTabs} defaultValue="pending" />);
      expect(screen.getByRole("tablist").scrollLeft).toBe(0);
    });
  });

  it("drops the param when selecting the default tab", () => {
    render(<UrlTabs tabs={tabs} defaultValue="all" />);
    fireEvent.click(screen.getByRole("tab", { name: /Todas/ }));
    expect(replace).toHaveBeenCalledWith("/dashboard/x?club=3", { scroll: false });
  });
});
