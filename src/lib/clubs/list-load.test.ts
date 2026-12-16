import { describe, expect, it, vi } from "vitest";

import type { ClubsListLoad } from "./list-load";
import { loadClubsListDroppingScopeFilters } from "./list-load";

const ok = { ok: true, items: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 }, signals: null } as ClubsListLoad;
const forbidden = { ok: false, error: { kind: "forbidden" } } as ClubsListLoad;
const broken = { ok: false, error: { kind: "error" } } as ClubsListLoad;
const base = { page: 1, limit: 20, search: "Ori", signal: "to_enroll", active: true } as const;

describe("loadClubsListDroppingScopeFilters", () => {
  it("retries once without field and district on a 403, keeping search, tab and status", async () => {
    const load = vi.fn().mockResolvedValueOnce(forbidden).mockResolvedValueOnce(ok);

    const out = await loadClubsListDroppingScopeFilters({ ...base, localFieldId: 5, districtId: 9 }, load);

    expect(out).toEqual({ result: ok, dropped: true });
    expect(load).toHaveBeenCalledTimes(2);
    expect(load.mock.calls[1][0]).toEqual({ ...base, localFieldId: undefined, districtId: undefined });
  });

  it("keeps a 403 that has no such filter", async () => {
    const load = vi.fn().mockResolvedValue(forbidden);

    const out = await loadClubsListDroppingScopeFilters(base, load);

    expect(out).toEqual({ result: forbidden, dropped: false });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps a 403 on the retry, and retries only once", async () => {
    const load = vi.fn().mockResolvedValue(forbidden);

    const out = await loadClubsListDroppingScopeFilters({ ...base, districtId: 9 }, load);

    expect(out.result).toBe(forbidden);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("does not retry other failures or successes", async () => {
    for (const result of [broken, ok]) {
      const load = vi.fn().mockResolvedValue(result);
      const out = await loadClubsListDroppingScopeFilters({ ...base, localFieldId: 5 }, load);
      expect(out).toEqual({ result, dropped: false });
      expect(load).toHaveBeenCalledTimes(1);
    }
  });
});
