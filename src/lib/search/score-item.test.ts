import { describe, expect, it } from "vitest";

import { RECORD_VALUE_PREFIX, scoreSearchItem } from "./score-item";

describe("scoreSearchItem", () => {
  it("needs whole words, not scattered letters", () => {
    expect(
      scoreSearchItem("Catálogos Geografía · Uniones a iglesias", "aguilas", [
        "Geografía · Uniones a iglesias",
      ]),
    ).toBe(0);
  });

  it("ignores accents, case and word order", () => {
    expect(scoreSearchItem("Catálogos Geografía · Países", "paises GEOGRAFIA", ["Geografía · Países"])).toBe(1);
  });

  it("orders page name, then records, then pages matched by group", () => {
    const record = scoreSearchItem(`${RECORD_VALUE_PREFIX}club-1`, "catalogos");
    const byGroup = scoreSearchItem("Catálogos Alergias", "catalogos", ["Alergias"]);
    expect(record).toBeLessThan(1);
    expect(byGroup).toBeGreaterThan(0);
    expect(byGroup).toBeLessThan(record);
  });
});
