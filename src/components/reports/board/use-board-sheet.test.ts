import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

import { useBoardSheet } from "./use-board-sheet";

const search = { value: new URLSearchParams() };

vi.mock("next/navigation", () => ({ useSearchParams: () => search.value }));

function sync() {
  search.value = new URLSearchParams(window.location.search);
}

type Row = { club_section_id: number; state: string };
const rows: Row[] = [
  { club_section_id: 1, state: "late" },
  { club_section_id: 2, state: "late" },
  { club_section_id: 3, state: "empty" },
];

afterEach(() => {
  window.history.replaceState(null, "", "/");
  sync();
});

describe("useBoardSheet", () => {
  it("writes the open section and the attention view into the URL", () => {
    const { result, rerender } = renderHook(({ live }) => useBoardSheet(live), { initialProps: { live: rows } });
    act(() => result.current.openRow(2));
    sync();
    rerender({ live: rows });
    expect(window.location.search).toContain("open=2");
    expect(window.location.search).toContain("view=attention");
    expect(result.current.current?.club_section_id).toBe(2);
  });

  it("keeps a solved row in its place with its new state while the sheet is open", () => {
    const { result, rerender } = renderHook(({ live }) => useBoardSheet(live), { initialProps: { live: rows } });
    act(() => result.current.openRow(1));
    sync();
    rerender({ live: rows });
    act(() => result.current.remember({ club_section_id: 1, state: "delivered" }));
    // The server list drops the delivered row; the sheet's list does not move.
    rerender({ live: rows.slice(1) });
    expect(result.current.rows.map((row) => row.club_section_id)).toEqual([1, 2, 3]);
    expect(result.current.rows[0].state).toBe("delivered");
  });

  it("follows the server list again once closed", () => {
    const { result, rerender } = renderHook(({ live }) => useBoardSheet(live), { initialProps: { live: rows } });
    act(() => result.current.openRow(1));
    sync();
    rerender({ live: rows });
    act(() => result.current.close());
    sync();
    rerender({ live: rows.slice(1) });
    expect(result.current.open).toBeUndefined();
    expect(result.current.rows.map((row) => row.club_section_id)).toEqual([2, 3]);
  });
});
