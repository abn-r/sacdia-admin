import { describe, expect, it } from "vitest";
import { formatBalancePesos, formatPesos, formatSignedPesos } from "./money";

describe("whole-peso formatter", () => {
  it("never prints cents", () => {
    expect(formatPesos(14250)).toBe("$14,250");
    expect(formatPesos(0)).toBe("$0");
    expect(formatPesos(14250.4)).toBe("$14,250");
  });

  it("signs movements and only negative balances", () => {
    expect(formatSignedPesos(300)).toBe("+$300");
    expect(formatSignedPesos(-300)).toBe("−$300");
    expect(formatSignedPesos(0)).toBe("$0");
    expect(formatBalancePesos(500)).toBe("$500");
    expect(formatBalancePesos(-500)).toBe("−$500");
  });

  it("returns a dash for non-finite input", () => {
    expect(formatPesos(Number.NaN)).toBe("—");
  });
});
