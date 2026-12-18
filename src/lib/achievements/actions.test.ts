import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ update: vi.fn(), create: vi.fn() }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/auth/require-capability", () => ({ requireCapability: async () => ({ ok: true }) }));
vi.mock("@/lib/api/achievements", () => ({
  listAchievementsAdmin: vi.fn(),
  createAchievementCategory: vi.fn(),
  updateAchievementCategory: vi.fn(),
  deleteAchievementCategory: vi.fn(),
  createAchievement: (...args: unknown[]) => mocks.create(...args),
  updateAchievement: (...args: unknown[]) => mocks.update(...args),
  deleteAchievement: vi.fn(),
}));

import { createAchievementAction, updateAchievementAction } from "./actions";

function achievementForm(prerequisite: string | null): FormData {
  const form = new FormData();
  form.set("id", "3");
  form.set("name", "Aventurero Avanzado");
  form.set("type", "THRESHOLD");
  form.set("tier", "SILVER");
  form.set("points", "40");
  form.set("category_id", "1");
  form.set("criteria", JSON.stringify({ event: "class.completed", operator: "gte", target: 3 }));
  if (prerequisite !== null) form.set("prerequisite_id", prerequisite);
  return form;
}

describe("achievement actions: prerequisite", () => {
  beforeEach(() => {
    mocks.update.mockReset().mockResolvedValue({});
    mocks.create.mockReset().mockResolvedValue({ data: { achievement_id: 30 } });
  });

  it("clears the prerequisite when the form posts «Nada antes» (empty)", async () => {
    await updateAchievementAction({}, achievementForm(""));
    expect(mocks.update).toHaveBeenCalledWith(3, expect.objectContaining({ prerequisite_id: null }));
  });

  it("keeps the chosen prerequisite", async () => {
    await updateAchievementAction({}, achievementForm("2"));
    expect(mocks.update).toHaveBeenCalledWith(3, expect.objectContaining({ prerequisite_id: 2 }));
  });

  it("leaves the prerequisite alone when the form does not send the field", async () => {
    await updateAchievementAction({}, achievementForm(null));
    expect(mocks.update.mock.calls[0][1].prerequisite_id).toBeUndefined();
  });

  it("creates without a prerequisite when none is chosen", async () => {
    await createAchievementAction({}, achievementForm(""));
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ prerequisite_id: null }));
  });
});
