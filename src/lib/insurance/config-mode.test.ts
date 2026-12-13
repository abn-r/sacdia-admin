import { describe, expect, it } from "vitest";

import { parseLocalFieldParam, resolveConfigMode } from "@/lib/insurance/config";

describe("resolveConfigMode", () => {
  it("is read only without can_configure, whatever else the viewer has", () => {
    expect(
      resolveConfigMode(
        { can_configure: false, config_local_field_id: 3, can_choose_config_field: true },
        3,
        [3],
      ),
    ).toEqual({ kind: "read" });
  });

  it("edits the own field of an anchored configurer", () => {
    expect(
      resolveConfigMode(
        { can_configure: true, config_local_field_id: 3, can_choose_config_field: false },
        9,
        [3],
      ),
    ).toEqual({ kind: "own", localFieldId: null });
  });

  it("lets a super-admin pick, and only among the fields of the territory", () => {
    const viewer = { can_configure: true, config_local_field_id: null, can_choose_config_field: true };
    expect(resolveConfigMode(viewer, null, [1, 2])).toEqual({ kind: "pick" });
    expect(resolveConfigMode(viewer, 2, [1, 2])).toEqual({ kind: "picked", localFieldId: 2 });
    expect(resolveConfigMode(viewer, 9, [1, 2])).toEqual({ kind: "pick" });
  });
});

describe("parseLocalFieldParam", () => {
  it("accepts a positive integer only", () => {
    expect(parseLocalFieldParam("12")).toBe(12);
    expect(parseLocalFieldParam("0")).toBeNull();
    expect(parseLocalFieldParam("1.5")).toBeNull();
    expect(parseLocalFieldParam(["1"])).toBeNull();
    expect(parseLocalFieldParam(undefined)).toBeNull();
  });
});
