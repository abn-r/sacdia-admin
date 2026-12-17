import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ getEvidenceDetail: vi.fn() }));
vi.mock("@/lib/api/evidence-review", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/evidence-review")>()),
  getEvidenceDetail: api.getEvidenceDetail,
}));

import { EVIDENCE_DETAIL_REFETCH_MS, useEvidenceDetail } from "./queue-hooks";

function setup(enabled: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 5 * 60_000 } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  renderHook(() => useEvidenceDetail("honor", 10, enabled), { wrapper });
  return client;
}

describe("useEvidenceDetail", () => {
  it("never serves cached signed URLs and refetches before they expire", async () => {
    api.getEvidenceDetail.mockResolvedValue({ id: 10 });
    const client = setup(true);
    await waitFor(() => expect(api.getEvidenceDetail).toHaveBeenCalled());
    const options = client.getQueryCache().getAll()[0]!.observers[0]!.options;
    expect(options.staleTime).toBe(0);
    expect(options.refetchInterval).toBe(EVIDENCE_DETAIL_REFETCH_MS);
    expect(EVIDENCE_DETAIL_REFETCH_MS).toBeLessThan(300_000);
  });

  it("does not poll while disabled", () => {
    api.getEvidenceDetail.mockClear();
    const client = setup(false);
    expect(api.getEvidenceDetail).not.toHaveBeenCalled();
    expect(client.getQueryCache().getAll()[0]!.observers[0]!.options.refetchInterval).toBe(false);
  });
});
