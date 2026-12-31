import { describe, expect, it } from "vitest";

import * as sectionLabel from "./section-label";

const { buildSectionRankingLabel } = sectionLabel;

describe("buildSectionRankingLabel", () => {
  it("joins club and section", () => {
    expect(buildSectionRankingLabel("Guías Mayores", "Club Orión", "Sección")).toBe(
      "Club Orión · Guías Mayores",
    );
  });

  it("shows only the section when the club is unknown or repeats it", () => {
    expect(buildSectionRankingLabel("Guías Mayores", null, "Sección")).toBe("Guías Mayores");
    expect(buildSectionRankingLabel("Orión", "orión", "Sección")).toBe("Orión");
  });

  it("falls back to the club, then to the generic label, never an id", () => {
    expect(buildSectionRankingLabel(null, "Club Orión", "Sección")).toBe("Club Orión");
    expect(buildSectionRankingLabel("  ", undefined, "Sección")).toBe("Sección");
  });
});

it("no longer builds a link to a per-member list", () => {
  expect(sectionLabel).not.toHaveProperty("buildSectionMembersHref");
});
