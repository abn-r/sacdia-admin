import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockApiRequest } = vi.hoisted(() => ({ mockApiRequest: vi.fn() }));

vi.mock("@/lib/api/client", () => ({
  apiRequest: mockApiRequest,
  apiRequestFromClient: vi.fn(),
}));

import { getTransferRequests } from "@/lib/api/requests";

// Shapes as `RequestsService` returns them (Prisma rows + includes).
const section = (id: number, club: string, type: string) => ({
  club_section_id: id,
  clubs: { name: club },
  club_types: { name: type },
});

const user = (id: string, name: string, last: string) => ({
  user_id: id,
  name,
  paternal_last_name: last,
});

describe("requests API contract", () => {
  beforeEach(() => mockApiRequest.mockReset());

  it("maps backend transfer rows to the admin shape", async () => {
    mockApiRequest.mockResolvedValue({
      status: "success",
      data: [
        {
          transfer_request_id: "tr-1",
          user_id: "u-1",
          from_section_id: 10,
          to_section_id: 20,
          reason: "Cambio de ciudad",
          status: "pending",
          review_comment: null,
          reviewed_at: null,
          created_at: "2026-06-25T12:00:00.000Z",
          user: user("u-1", "Ana", "Ruiz"),
          from_section: section(10, "Club Águilas", "Conquistadores"),
          to_section: section(20, "Club Halcones", "Conquistadores"),
          reviewer: null,
        },
      ],
    });

    const [row] = await getTransferRequests({ section_id: 20 });

    expect(mockApiRequest).toHaveBeenCalledWith("/requests/transfers", {
      params: { sectionId: 20 },
    });
    expect(row).toEqual(
      expect.objectContaining({
        request_id: "tr-1",
        status: "PENDING",
        reason: "Cambio de ciudad",
        requester: expect.objectContaining({
          user_id: "u-1",
          first_name: "Ana",
          last_name: "Ruiz",
        }),
        from_section: { section_id: 10, name: "Club Águilas · Conquistadores" },
        to_section: { section_id: 20, name: "Club Halcones · Conquistadores" },
      }),
    );
  });
});
