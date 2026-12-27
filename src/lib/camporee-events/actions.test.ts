import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn() }));
vi.mock("@/lib/auth/screen-catalog", () => ({
  camporeeScreenId: vi.fn(),
  canCapability: vi.fn(() => true),
}));
vi.mock("@/lib/auth/territory-scope", () => ({
  listLocalFieldsForTerritory: vi.fn(),
  listUnionsForTerritory: vi.fn(),
  resolveAdminTerritoryScope: vi.fn(),
}));
const updateTemplateMock = vi.fn();
vi.mock("@/lib/api/camporee-events", () => ({
  updateCamporeeEventTemplate: (...args: unknown[]) => updateTemplateMock(...args),
}));
vi.mock("@/lib/api/camporee-scoring", () => ({}));

import { resolveAdminTerritoryScope } from "@/lib/auth/territory-scope";
import { createCamporeeEventTemplateAction, updateCamporeeEventTemplateAction } from "./actions";

describe("camporee event actions validation field", () => {
  it("reports the offending input name", async () => {
    const fd = new FormData();
    fd.set("scope", "union");
    fd.set("event_type_id", "1");
    fd.set("title", "");
    const result = await createCamporeeEventTemplateAction({}, fd);
    expect(result).toEqual({ error: "El título es obligatorio.", field: "title" });
  });
});

describe("updateCamporeeEventTemplateAction", () => {
  it("never sends the owner fields the update DTO rejects", async () => {
    vi.mocked(resolveAdminTerritoryScope).mockReturnValue({ level: "all" });
    const fd = new FormData();
    for (const [key, value] of Object.entries({
      id: "7",
      scope: "union",
      union_id: "2",
      event_type_id: "1",
      title: "Orden cerrado",
      max_points: "100",
      participants_mode: "count",
      participants_count: "8",
    })) {
      fd.set(key, value);
    }

    await updateCamporeeEventTemplateAction({}, fd);

    expect(updateTemplateMock).toHaveBeenCalledTimes(1);
    const [id, body] = updateTemplateMock.mock.calls[0]!;
    expect(id).toBe(7);
    expect(body).toMatchObject({ title: "Orden cerrado" });
    expect(Object.keys(body)).not.toEqual(expect.arrayContaining(["scope"]));
    expect(Object.keys(body)).not.toContain("union_id");
    expect(Object.keys(body)).not.toContain("local_field_id");
  });
});
