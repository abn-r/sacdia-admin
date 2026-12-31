import { beforeEach, describe, expect, it, vi } from "vitest";

const apiRequest = vi.fn();
vi.mock("@/lib/api/client", () => ({
  API_BASE_URL: "http://api.test",
  apiRequest: (...args: unknown[]) => apiRequest(...args),
  getClientAuthToken: vi.fn(),
}));
vi.mock("@/lib/api/clubs", () => ({
  listNormalizedClubSectionMembers: vi.fn().mockResolvedValue([]),
}));

import {
  getPaymentOrder,
  getPaymentOrdersQueue,
  normalizePaymentOrdersQueue,
} from "./field-payment-orders";

const ROW = {
  field_payment_order_id: "o-1",
  folio_reference: "ORD20260031",
  purpose: "CAMPOREE",
  status: "PROOF_SUBMITTED",
  club: { club_id: 10, name: "Club Orión" },
  section: { club_section_id: 20, club_type_name: "Conquistadores" },
  local_field: { local_field_id: 1, name: "Asociación Sierra Norte" },
  origin: { kind: "local_camporee", id: 4, name: "Camporee de Campo «Raíces» 2027" },
  beneficiary_count: 5,
  total_centavos: 325000,
  currency: "MXN",
  created_at: "2026-11-01T00:00:00.000Z",
  expires_at: "2026-12-30T00:00:00.000Z",
  proof_submitted_at: "2026-12-01T00:00:00.000Z",
  last_rejection: { rejected_at: "2026-11-24T09:10:00.000Z", reason: "Foto cortada" },
  rejected_expires_at: null,
  waiting_since: "2026-12-01T00:00:00.000Z",
  waiting_days: 9,
  viewer_can_approve: true,
};

describe("getPaymentOrdersQueue", () => {
  beforeEach(() => apiRequest.mockReset());

  it("sends tab, purpose, search and page to the server", async () => {
    apiRequest.mockResolvedValue({ status: "success", data: { data: [] } });
    await getPaymentOrdersQueue({
      club_id: 11,
      tab: "rejected",
      purpose: "INSURANCE",
      search: "  Orión ",
      page: 3,
      limit: 50,
    });
    expect(apiRequest).toHaveBeenCalledWith("/payment-orders/queue", {
      params: {
        tab: "rejected",
        club_id: "11",
        purpose: "INSURANCE",
        search: "Orión",
        page: "3",
        limit: "50",
      },
    });
  });

  it("leaves page 1 and empty values out of the query", async () => {
    apiRequest.mockResolvedValue({ data: {} });
    await getPaymentOrdersQueue({ tab: "to_review", search: "  ", page: 1 });
    expect(apiRequest).toHaveBeenCalledWith("/payment-orders/queue", {
      params: { tab: "to_review" },
    });
    await getPaymentOrdersQueue();
    expect(apiRequest).toHaveBeenLastCalledWith("/payment-orders/queue", {
      params: undefined,
    });
  });

  it("reads the wrapped `{ status, data: { viewer, counts, data, meta } }` payload", async () => {
    apiRequest.mockResolvedValue({
      status: "success",
      data: {
        viewer: { access: "review", can_review: true, scope: { level: "local_field", id: 1 } },
        counts: { to_review: 4, awaiting_payment: 3, rejected: 2, all: 20 },
        data: [ROW],
        clubs: [
          { club_id: 10, name: "Club Orión" },
          { club_id: 0, name: "sin id" },
        ],
        meta: { page: 2, limit: 20, total: 21, totalPages: 2 },
      },
    });
    const result = await getPaymentOrdersQueue({ tab: "to_review" });
    expect(result.viewer).toEqual({
      access: "review",
      can_review: true,
      scope: { level: "local_field", id: 1 },
    });
    expect(result.clubs).toEqual([{ club_id: 10, name: "Club Orión" }]);
    expect(result.counts.to_review).toBe(4);
    expect(result.meta).toEqual({ page: 2, limit: 20, total: 21, totalPages: 2 });
    expect(result.items[0]).toMatchObject({
      field_payment_order_id: "o-1",
      club: { name: "Club Orión" },
      origin: { kind: "local_camporee", name: "Camporee de Campo «Raíces» 2027" },
      waiting_days: 9,
      viewer_can_approve: true,
      last_rejection: { reason: "Foto cortada" },
    });
  });
});

describe("normalizePaymentOrdersQueue", () => {
  it("falls back to a read-only viewer, zero counts and no rows", () => {
    const result = normalizePaymentOrdersQueue(undefined);
    expect(result.viewer).toEqual({
      access: "read",
      can_review: false,
      scope: { level: "sections", id: null },
    });
    expect(result.counts).toEqual({ to_review: 0, awaiting_payment: 0, rejected: 0, all: 0 });
    expect(result.items).toEqual([]);
    expect(result.clubs).toEqual([]);
    expect(result.meta.total).toBe(0);
  });

  it("never lets a viewer review unless can_review is true", () => {
    const result = normalizePaymentOrdersQueue({
      viewer: { access: "review", can_review: false },
    });
    expect(result.viewer.access).toBe("read");
  });

  it("drops rows without an id and fills the rest of a thin row with safe values", () => {
    const result = normalizePaymentOrdersQueue({
      data: [{ nonsense: true }, { field_payment_order_id: "o-2" }],
    });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      field_payment_order_id: "o-2",
      beneficiary_count: 0,
      origin: null,
      last_rejection: null,
      viewer_can_approve: false,
      waiting_days: 0,
    });
  });
});

describe("getPaymentOrder viewer", () => {
  beforeEach(() => apiRequest.mockReset());

  it("keeps the viewer of the detail and defaults to read-only without it", async () => {
    apiRequest.mockResolvedValueOnce({
      data: {
        field_payment_order_id: "o-1",
        club_id: 10,
        club_section_id: 20,
        lines: [],
        viewer: { can_review: true, can_approve: false },
        proof_submitted_at: "2026-12-01T00:00:00.000Z",
        rejected_at: null,
      },
    });
    const order = await getPaymentOrder("o-1");
    expect(order.viewer).toEqual({ can_review: true, can_approve: false });
    expect(order.proof_submitted_at).toBe("2026-12-01T00:00:00.000Z");

    apiRequest.mockResolvedValueOnce({
      data: { field_payment_order_id: "o-2", club_id: 10, club_section_id: 20, lines: [] },
    });
    expect((await getPaymentOrder("o-2")).viewer).toEqual({
      can_review: false,
      can_approve: false,
    });
  });
});
