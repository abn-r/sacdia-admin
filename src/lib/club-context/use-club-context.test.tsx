import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ pathname: "/dashboard/clubs/activities", search: "club=21", replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

import { rememberClubContext, useClubContext } from "./use-club-context";

afterEach(() => {
  cleanup();
  nav.replace.mockClear();
});

describe("useClubContext under a route modal", () => {
  it("does not write the remembered club into the modal's URL", () => {
    rememberClubContext(1, null);
    const { rerender } = renderHook(() => useClubContext());

    nav.pathname = "/dashboard/clubs/activities/34/edit";
    nav.search = "";
    rerender();

    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("still surfaces it on the page opened without a club", () => {
    rememberClubContext(1, null);
    nav.pathname = "/dashboard/finances";
    nav.search = "";
    renderHook(() => useClubContext());

    expect(nav.replace).toHaveBeenCalledWith("/dashboard/finances?club=1", { scroll: false });
  });
});
