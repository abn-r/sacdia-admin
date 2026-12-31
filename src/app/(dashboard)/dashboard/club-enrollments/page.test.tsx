import { describe, expect, it, vi } from "vitest";

const { listLocalFields } = vi.hoisted(() => ({
  listLocalFields: vi.fn(async () => [
    { local_field_id: 5, name: "Los Tuxtlas", union_id: 1, active: true },
  ]),
}));

vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/api/geography", () => ({ listLocalFields, listUnions: vi.fn() }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canViewScreen: () => true }));
vi.mock("@/lib/auth/session", () => ({
  requireAdminUser: async () => ({
    authorization: {
      territory: { level: "local_field", division_id: 1, union_id: 1, local_field_id: 3 },
    },
  }),
}));

import ClubEnrollmentsReviewPage from "./page";

describe("ClubEnrollmentsReviewPage", () => {
  it("offers a local field director only their own field", async () => {
    const element = (await ClubEnrollmentsReviewPage()) as {
      props: { localFields: Array<{ local_field_id: number }> };
    };

    expect(element.props.localFields.map((field) => field.local_field_id)).toEqual([3]);
    expect(listLocalFields).not.toHaveBeenCalled();
  });
});
