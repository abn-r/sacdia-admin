import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createHonor: vi.fn(),
  updateHonor: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn(async () => ({})) }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canCapability: vi.fn(() => true) }));
vi.mock("@/lib/catalogs/action-messages", () => ({
  catalogActionText: vi.fn(async (_entity: string, key: string) => key),
  catalogValidationText: vi.fn(async (key: string) => key),
}));
vi.mock("@/lib/api/admin-honors-catalog", () => ({
  createAdminHonor: mocks.createHonor,
  updateAdminHonor: mocks.updateHonor,
  deleteAdminHonor: vi.fn(),
}));

import { createHonorAction, updateHonorAction } from "@/lib/catalogs/honors/actions";

/** The fields `HonorFormDialog` submits; it has no master honor field. */
function honorForm(extra: Record<string, string> = {}): FormData {
  const formData = new FormData();
  const entries = {
    name: "Acuarios",
    description: "",
    honor_image: "acuarios.png",
    material_url: "acuarios.pdf",
    honors_category_id: "3",
    club_type_id: "2",
    approval: "1",
    skill_level: "1",
    year: "",
    ...extra,
  };
  for (const [key, value] of Object.entries(entries)) formData.set(key, value);
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createHonor.mockResolvedValue({});
  mocks.updateHonor.mockResolvedValue({});
});

describe("updateHonorAction master honor", () => {
  it("leaves the stored master honor alone when the form has no such field", async () => {
    expect(await updateHonorAction({}, honorForm({ honor_id: "442" }))).toEqual({ ok: true });
    expect(mocks.updateHonor).toHaveBeenCalledWith(442, expect.objectContaining({ name: "Acuarios" }));
    // The API ignores a missing key but stores an explicit null.
    expect(mocks.updateHonor.mock.calls[0]![1]).not.toHaveProperty("master_honors_id");
  });

  it("sends the master honor the form carries", async () => {
    await updateHonorAction({}, honorForm({ honor_id: "442", master_honors_id: "1" }));
    expect(mocks.updateHonor.mock.calls[0]![1]).toHaveProperty("master_honors_id", 1);
  });

  it("clears the master honor only when the form carries the field empty", async () => {
    await updateHonorAction({}, honorForm({ honor_id: "442", master_honors_id: "" }));
    expect(mocks.updateHonor.mock.calls[0]![1]).toHaveProperty("master_honors_id", null);
  });
});

describe("createHonorAction master honor", () => {
  it("creates without the key when the form has no such field", async () => {
    expect(await createHonorAction({}, honorForm())).toEqual({ ok: true });
    expect(mocks.createHonor.mock.calls[0]![0]).not.toHaveProperty("master_honors_id");
  });
});
