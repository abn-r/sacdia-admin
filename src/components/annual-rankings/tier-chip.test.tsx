import { describe, expect, it } from "vitest";

import { tierIcon, tierPosition } from "./tier-chip";

const TIERS = [
  { slug: "diamante", name: "Diamante" },
  { slug: "oro", name: "Oro" },
  { slug: "plata", name: "Plata" },
  { slug: "bronce", name: "Bronce" },
];

describe("tier icons", () => {
  it("goes by position among the active tiers: gem, award, then medal", () => {
    expect(tierIcon(tierPosition(TIERS, { slug: "diamante" })).displayName).toBe("Gem");
    expect(tierIcon(tierPosition(TIERS, { slug: "oro" })).displayName).toBe("Award");
    expect(tierIcon(tierPosition(TIERS, { slug: "plata" })).displayName).toBe("Medal");
    expect(tierIcon(tierPosition(TIERS, { slug: "bronce" })).displayName).toBe("Medal");
  });

  it("matches by name when the slug is unknown and falls back to award", () => {
    expect(tierPosition(TIERS, { slug: "x", name: "Oro" })).toBe(1);
    expect(tierIcon(tierPosition(TIERS, { slug: "x", name: "Cobre" })).displayName).toBe("Award");
    expect(tierIcon(null).displayName).toBe("Award");
  });
});
