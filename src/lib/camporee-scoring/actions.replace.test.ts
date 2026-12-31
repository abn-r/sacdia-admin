import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn(async () => ({})) }));
vi.mock("@/lib/auth/screen-catalog", () => ({
  camporeeScreenId: () => "camporees-local",
  canCapability: () => true,
}));
vi.mock("@/lib/api/camporee-scoring", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/camporee-scoring")>()),
  assignCamporeeEventJudge: vi.fn(),
  deleteCamporeeEventJudgeAssignment: vi.fn(),
  updateCamporeeEventJudgeAssignment: vi.fn(),
}));

import {
  assignCamporeeEventJudge,
  deleteCamporeeEventJudgeAssignment,
  updateCamporeeEventJudgeAssignment,
} from "@/lib/api/camporee-scoring";
import { ApiError } from "@/lib/api/client";
import { replaceCamporeeEventJudgeAssignmentAction } from "./actions";

function form() {
  const data = new FormData();
  data.set("assignment_id", "old");
  data.set("event_id", "10");
  data.set("club_section_id", "99");
  data.set("camporee_judge_id", "judge-2");
  data.set("judge_role", "primary");
  return data;
}

const ownSection = () =>
  new ApiError("conflict", 409, { code: "CAMPOREE_SCORING_JUDGE_OWN_SECTION" });

describe("replaceCamporeeEventJudgeAssignmentAction", () => {
  beforeEach(() => {
    vi.mocked(assignCamporeeEventJudge).mockReset();
    vi.mocked(deleteCamporeeEventJudgeAssignment).mockReset().mockResolvedValue(undefined as never);
    vi.mocked(updateCamporeeEventJudgeAssignment).mockReset().mockResolvedValue({} as never);
  });

  it("puts the old judge back when the new one is refused", async () => {
    vi.mocked(assignCamporeeEventJudge).mockRejectedValue(ownSection());

    const result = await replaceCamporeeEventJudgeAssignmentAction({}, form());

    expect(updateCamporeeEventJudgeAssignment).toHaveBeenCalledWith("old", { active: true });
    expect(result.error).toContain("pertenece a la sección");
  });

  it("still reports the refusal when the old judge cannot come back", async () => {
    vi.mocked(assignCamporeeEventJudge).mockRejectedValue(ownSection());
    vi.mocked(updateCamporeeEventJudgeAssignment).mockRejectedValue(ownSection());

    const result = await replaceCamporeeEventJudgeAssignmentAction({}, form());

    expect(result.error).toContain("pertenece a la sección");
  });

  it("restores nothing when the old judge was never removed", async () => {
    vi.mocked(deleteCamporeeEventJudgeAssignment).mockRejectedValue(new ApiError("x", 500, {}));

    await replaceCamporeeEventJudgeAssignmentAction({}, form());

    expect(assignCamporeeEventJudge).not.toHaveBeenCalled();
    expect(updateCamporeeEventJudgeAssignment).not.toHaveBeenCalled();
  });
});
