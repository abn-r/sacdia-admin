import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCamporeeById, getUnionCamporeeById, apiRequest } = vi.hoisted(() => ({
  getCamporeeById: vi.fn(),
  getUnionCamporeeById: vi.fn(),
  apiRequest: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: vi.fn(), notFound: vi.fn() }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canCapability: vi.fn(() => true) }));
vi.mock("@/lib/api/client", () => ({ apiRequest }));
vi.mock("@/lib/api/camporees", () => ({
  getCamporeeById,
  getUnionCamporeeById,
  getEnrolledClubs: vi.fn(async () => []),
  getUnionEnrolledClubs: vi.fn(async () => []),
}));
vi.mock("@/lib/api/camporee-events", () => ({ listCamporeeEventTypes: vi.fn(async () => []) }));
vi.mock("@/lib/api/camporee-venues", () => ({
  listLocalCamporeeVenues: vi.fn(async () => []),
  listUnionCamporeeVenues: vi.fn(async () => []),
}));
vi.mock("@/lib/api/camporee-scoring", () => ({ getCamporeeEventRubrics: vi.fn(async () => []) }));
vi.mock("@/lib/camporee-events/actions", () => ({ submitBoundCamporeeAgendaEventAction: vi.fn() }));

import type { AuthUser } from "@/lib/auth/types";
import {
  loadCreateCamporeeEventFormData,
  loadEditCamporeeEventFormData,
} from "./event-form-data";

const userAt = (level: string, capabilities: string[] = [], ids: Record<string, number> = {}) =>
  ({ authorization: { territory: { level, ...ids }, capabilities } }) as unknown as AuthUser;

describe("camporee event form loaders: read-only territories", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCamporeeById.mockResolvedValue({ local_camporee_id: 5, name: "Camporee", local_field_id: 4 });
    getUnionCamporeeById.mockResolvedValue({ union_camporee_id: 5, name: "Camporee", union_id: 2 });
    apiRequest.mockResolvedValue({ camporee_event_id: 9 });
  });

  it.each(["division", "unconfigured"])("%s cannot open create or edit by URL", async (level) => {
    for (const scope of ["local", "union"] as const) {
      const list = scope === "union" ? "/dashboard/campamentos/union" : "/dashboard/campamentos";
      expect(await loadCreateCamporeeEventFormData(userAt(level), scope, "5")).toEqual({
        status: "forbidden",
        redirectTo: list,
      });
      expect(await loadEditCamporeeEventFormData(userAt(level), scope, "5", "9")).toEqual({
        status: "forbidden",
        redirectTo: list,
      });
    }
    expect(getCamporeeById).not.toHaveBeenCalled();
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it("a territory that writes, or camporees.manage_territory, still gets the form", async () => {
    for (const user of [userAt("union", [], { union_id: 2 }), userAt("division", ["camporees.manage_territory"])]) {
      expect((await loadCreateCamporeeEventFormData(user, "union", "5")).status).toBe("ok");
      expect((await loadEditCamporeeEventFormData(user, "union", "5", "9")).status).toBe("ok");
    }
  });

  it("only the organizer's territory opens the form; the others go back to the agenda", async () => {
    const field = userAt("local_field", [], { local_field_id: 4 });
    const agenda = "/dashboard/campamentos/union/5?tab=events";
    expect((await loadCreateCamporeeEventFormData(field, "local", "5")).status).toBe("ok");
    expect(await loadCreateCamporeeEventFormData(field, "union", "5")).toEqual({ status: "forbidden", redirectTo: agenda });
    expect(await loadEditCamporeeEventFormData(field, "union", "5", "9")).toEqual({ status: "forbidden", redirectTo: agenda });
    const otherUnion = userAt("union", [], { union_id: 3 });
    expect((await loadCreateCamporeeEventFormData(otherUnion, "union", "5")).status).toBe("forbidden");
  });
});
