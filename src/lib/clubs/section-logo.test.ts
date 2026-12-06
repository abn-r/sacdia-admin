import { describe, expect, it } from "vitest";
import { resolveClubTypeLogoSrc } from "./section-logo";

describe("resolveClubTypeLogoSrc", () => {
  it("matches the club type by slug or by name in any locale", () => {
    expect(resolveClubTypeLogoSrc({ slug: "pathfinders" })).toBe("/img/logos-secciones/conquistadores.png");
    expect(resolveClubTypeLogoSrc({ name: "Conquistadores" })).toBe("/img/logos-secciones/conquistadores.png");
    expect(resolveClubTypeLogoSrc({ name: "Desbravadores" })).toBe("/img/logos-secciones/conquistadores.png");
    expect(resolveClubTypeLogoSrc({ name: "Aventureros" })).toBe("/img/logos-secciones/aventureros.png");
    expect(resolveClubTypeLogoSrc({ slug: "adventurers" })).toBe("/img/logos-secciones/aventureros.png");
    expect(resolveClubTypeLogoSrc({ name: "Guías Mayores" })).toBe("/img/logos-secciones/guias-mayores.png");
  });

  it("returns null for an unknown type instead of guessing", () => {
    expect(resolveClubTypeLogoSrc({ name: "Club de lectura" })).toBeNull();
    expect(resolveClubTypeLogoSrc({})).toBeNull();
  });
});
