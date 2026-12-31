import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(`REDIRECT:${href}`);
  },
}));
vi.mock("../clubs/[clubId]/page", () => ({
  default: async ({ params, searchParams }: { params: Promise<{ clubId: string }>; searchParams: Promise<object> }) => (
    <main data-club={(await params).clubId} data-search={JSON.stringify(await searchParams)} />
  ),
}));
vi.mock("@/components/inventory/inventory-modal", () => ({
  InventoryModal: ({ dismissHref }: { dismissHref?: string }) => <div role="dialog" data-dismiss={dismissHref} />,
}));

import NewInventoryItemPage from "./page";

describe("/dashboard/inventory/new — direct load", () => {
  it("renders the club page underneath and the modal dismissing to it", async () => {
    const tree = (await NewInventoryItemPage({
      searchParams: Promise.resolve({ club: "10", section: "101" }),
    })) as React.ReactElement<{ children: React.ReactElement[] }>;
    const [clubPage, modal] = tree.props.children;
    // The club page is an async server component: resolve it like Next.js would.
    render(await (clubPage!.type as (p: unknown) => Promise<React.ReactElement>)(clubPage!.props));
    expect(screen.getByRole("main")).toHaveAttribute("data-club", "10");
    expect(screen.getByRole("main")).toHaveAttribute("data-search", JSON.stringify({ section: "101" }));
    expect(modal!.props).toMatchObject({
      searchParams: { club: "10", section: "101" },
      dismissHref: "/dashboard/inventory/clubs/10?section=101",
    });
  });

  it("without a club goes to the landing", async () => {
    await expect(NewInventoryItemPage({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      "REDIRECT:/dashboard/inventory",
    );
  });
});
