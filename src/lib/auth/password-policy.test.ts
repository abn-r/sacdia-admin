import { describe, expect, it } from "vitest";

import { checkNewPassword, passwordRequirements } from "./password-policy";

const met = (value: string) =>
  Object.fromEntries(passwordRequirements(value).map((r) => [r.id, r.met]));

describe("passwordRequirements", () => {
  it("marks nothing for an empty password", () => {
    expect(met("")).toEqual({ length: false, case: false, number: false, special: false });
  });

  it("marks each rule as it is satisfied", () => {
    expect(met("Hola")).toEqual({ length: false, case: true, number: false, special: false });
    expect(met("hola1")).toMatchObject({ case: false, number: true });
    expect(met("hola!")).toMatchObject({ special: true });
    expect(met("abcdefgh")).toMatchObject({ length: true, case: false });
  });

  it("counts any symbol as special, the hyphen included", () => {
    for (const value of ["Sacdia-2026ok", "-Sacdia2026ok", "Sacdia_2026ok"]) {
      expect(checkNewPassword(value)).toBeNull();
    }
    expect(checkNewPassword("Sacdia 2026 ñok")).toBe("special");
  });

  it("requires both cases on the same line", () => {
    expect(met("SOLOMAYUS")).toMatchObject({ case: false });
    expect(met("soloMinus")).toMatchObject({ case: true });
  });

  it("is all met exactly when checkNewPassword accepts it", () => {
    const valid = "Sacdia2026!ok";
    expect(passwordRequirements(valid).every((r) => r.met)).toBe(true);
    expect(checkNewPassword(valid)).toBeNull();
  });

  it("accepts 8 characters and rejects 7", () => {
    expect(checkNewPassword("Abcdef1!")).toBeNull();
    expect(checkNewPassword("Abcde1!")).toBe("min_length");
  });

  it("does not count a password over the maximum length", () => {
    expect(met("A" + "a1!".repeat(43))).toMatchObject({ length: false });
  });
});
