import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn(), apiRequestFromClient: vi.fn() }));
vi.mock("@/lib/api/client", () => ({
  apiRequest: mocks.apiRequest,
  apiRequestFromClient: mocks.apiRequestFromClient,
}));

import { evaluateSection, getEvaluationQueue, setEvidenceReviewerNote } from "./annual-folders";

beforeEach(() => vi.clearAllMocks());

describe("evidence folders API client", () => {
  it("writes and clears the reviewer note of an evidence with PATCH", async () => {
    mocks.apiRequestFromClient.mockResolvedValue({ status: "success", data: { evidence_id: "e1" } });
    await expect(setEvidenceReviewerNote("e1", "Foto borrosa")).resolves.toEqual({ evidence_id: "e1" });
    expect(mocks.apiRequestFromClient).toHaveBeenCalledWith(
      "/annual-folders/evidences/e1/reviewer-note",
      { method: "PATCH", body: { reviewer_note: "Foto borrosa" } },
    );
    await setEvidenceReviewerNote("e1", null);
    expect(mocks.apiRequestFromClient).toHaveBeenLastCalledWith(
      "/annual-folders/evidences/e1/reviewer-note",
      { method: "PATCH", body: { reviewer_note: null } },
    );
  });

  it("sends the field's rejection as decision + reason on the evaluate endpoint", async () => {
    mocks.apiRequestFromClient.mockResolvedValue({});
    await evaluateSection("f1", "s1", { decision: "REJECTED", reason: "Fotos de 2025" });
    expect(mocks.apiRequestFromClient).toHaveBeenCalledWith(
      "/annual-folders/f1/sections/s1/evaluate",
      { method: "POST", body: { decision: "REJECTED", reason: "Fotos de 2025" } },
    );
  });

  it("asks the queue for one situation and unwraps the counts", async () => {
    const counts = { por_evaluar: 1, en_union: 0, con_el_club: 2, lista_para_cerrar: 0, cerrada: 3 };
    mocks.apiRequest.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20, counts });
    const result = await getEvaluationQueue({ situation: "con_el_club", page: 1, limit: 20 });
    expect(mocks.apiRequest).toHaveBeenCalledWith("/annual-folders/evaluation/queue", {
      params: { situation: "con_el_club", page: 1, limit: 20 },
    });
    expect(result.counts).toEqual(counts);
  });
});
