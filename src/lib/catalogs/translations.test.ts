import { describe, expect, it } from "vitest";

import { readFormTranslations, toCatalogTranslations } from "./translations";

describe("toCatalogTranslations", () => {
  it("keeps editable locales and drops es and unknown ones", () => {
    expect(
      toCatalogTranslations([
        { locale: "es", name: "Primeros auxilios" },
        { locale: "en", name: "First aid", description: "Basics" },
        { locale: "de", name: "Erste Hilfe" },
      ]),
    ).toEqual([{ locale: "en", name: "First aid", description: "Basics" }]);
  });

  it("drops rows with no content and tolerates missing input", () => {
    expect(toCatalogTranslations([{ locale: "fr", name: " ", description: null }])).toEqual([]);
    expect(toCatalogTranslations(undefined)).toEqual([]);
  });
});

describe("readFormTranslations on update", () => {
  const form = (entries: Record<string, string>) => {
    const formData = new FormData();
    for (const [key, value] of Object.entries(entries)) formData.set(key, value);
    return formData;
  };

  it("sends [] only for a form that was loaded and emptied", () => {
    expect(readFormTranslations(form({ translations_loaded: "1" }), ["name"], "update")).toEqual([]);
    expect(readFormTranslations(form({ translations_dirty: "1" }), ["name"], "update")).toBeUndefined();
  });

  it("sends what was typed even when the stored rows were not loaded", () => {
    expect(
      readFormTranslations(form({ translations_dirty: "1", translation_en_name: "Nature" }), ["name"], "update"),
    ).toEqual([{ locale: "en", name: "Nature" }]);
  });
});
