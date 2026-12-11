import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listActivitiesMock = vi.fn();
vi.mock("@/lib/api/activities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/activities")>()),
  listActivities: (...args: unknown[]) => listActivitiesMock(...args),
}));
vi.mock("@/components/activities/activities-board", () => ({ ActivitiesBoard: () => null }));

import { BoardData } from "./board-data";
import { ApiError } from "@/lib/api/client";
import { periodOf } from "@/lib/activities/period";

const TODAY = "2026-11-24";
const PERIOD = periodOf("trimestre", TODAY);
const SECTIONS = [
  { id: 3, name: "Conquistadores", logoSrc: null },
  { id: 4, name: "Aventureros", logoSrc: null },
];

const row = (id: number, sectionId: number, date: string, extra: Record<string, unknown> = {}) => ({
  activity_id: id,
  name: `Actividad ${id}`,
  club_id: 1,
  club_section_id: sectionId,
  activity_date: date,
  activity_place: "Templo central",
  activity_type_id: 1,
  ...extra,
});

async function load(sections = SECTIONS) {
  const element = (await BoardData({
    state: "data",
    clubId: 1,
    clubName: "Club Orión",
    sections,
    sectionId: null,
    defaultView: "seccion",
    period: PERIOD,
    today: TODAY,
    capabilities: { create: true, update: true, delete: true, attendance: true },
  })) as React.ReactElement<{ state: string; rows?: Array<{ activity_id: number }>; upcoming?: unknown[]; error?: { kind: string } }>;
  return element.props;
}

beforeEach(() => {
  listActivitiesMock.mockImplementation(async (_club: number, query: { from?: string; include?: string }) => {
    if (query.include) {
      return {
        data: [
          row(1, 3, "2026-10-03", {
            instances: [{ section_id: 4, club_id: 1, club_type_name: "Aventureros" }],
            section_attendance: [
              { club_section_id: 3, present: 9, expected: null },
              { club_section_id: 4, present: 5, expected: null },
            ],
          }),
          row(2, 5, "2026-10-10"),
        ],
      };
    }
    return { data: [row(3, 4, "2026-12-01")] };
  });
});

afterEach(() => vi.clearAllMocks());

describe("BoardData", () => {
  it("asks for the period with each section's roll, and for the next year apart", async () => {
    await load();

    expect(listActivitiesMock).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ from: "2026-10-01", to: "2026-12-31", include: "section_attendance", limit: 100, page: 1 }),
    );
    expect(listActivitiesMock).toHaveBeenCalledWith(1, expect.objectContaining({ from: TODAY, to: "2027-11-24" }));
  });

  it("keeps the participating sections of a joint activity and drops sections the reader does not see", async () => {
    const props = await load();

    expect(props.state).toBe("data");
    expect(props.rows?.map((item) => item.activity_id)).toEqual([1]);
    expect(props.rows?.[0]).toMatchObject({ section_ids: [3, 4], is_joint: true });
  });

  it("reads every page the API returns (it caps a page at 100)", async () => {
    const page = (start: number) => Array.from({ length: 100 }, (_, index) => row(start + index, 3, "2026-10-01"));
    listActivitiesMock.mockReset();
    listActivitiesMock
      .mockResolvedValueOnce({ data: page(1), meta: { hasNextPage: true } })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [row(500, 3, "2026-10-01")], meta: { hasNextPage: false } });

    const props = await load();

    expect(props.rows).toHaveLength(101);
  });

  it("tells an empty club from an empty period", async () => {
    listActivitiesMock.mockResolvedValue({ data: [] });
    expect((await load()).state).toBe("empty");

    listActivitiesMock.mockImplementation(async (_club: number, query: { limit?: number; from?: string }) =>
      query.limit === 1 ? { data: [row(9, 3, "2025-01-01")] } : { data: [] },
    );
    expect((await load()).state).toBe("data");
  });

  it("shows the error state when the rows fail to load", async () => {
    listActivitiesMock.mockRejectedValue(new ApiError("boom", 500, null));

    const props = await load();

    expect(props.state).toBe("error");
    expect(props.error?.kind).toBe("error");
  });

  it("asks for nothing when the reader covers no section", async () => {
    const props = await load([]);

    expect(listActivitiesMock).not.toHaveBeenCalled();
    expect(props.state).toBe("data");
  });
});
