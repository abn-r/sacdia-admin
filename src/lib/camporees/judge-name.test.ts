import { describe, expect, it } from "vitest";
import { camporeeJudgeName } from "./judge-name";

describe("camporeeJudgeName", () => {
  it("prefers the full name and falls back to the first name", () => {
    expect(camporeeJudgeName({ full_name: "Mateo Herrera", name: "Mateo" })).toBe("Mateo Herrera");
    expect(camporeeJudgeName({ full_name: null, name: "Mateo" })).toBe("Mateo");
    expect(camporeeJudgeName({ name: null })).toBeNull();
  });
});
