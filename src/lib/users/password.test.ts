import { describe, expect, it, vi } from "vitest";
import {
  generatePassword,
  NEW_PASSWORD_MAX_LENGTH,
  NEW_PASSWORD_MIN_LENGTH,
  PASSWORD_SYMBOLS,
  validateNewPassword,
} from "./password";

describe("generatePassword", () => {
  it("has the requested length, clamped to the backend bounds", () => {
    expect(generatePassword()).toHaveLength(16);
    expect(generatePassword(20)).toHaveLength(20);
    expect(generatePassword(4)).toHaveLength(NEW_PASSWORD_MIN_LENGTH);
    expect(generatePassword(500)).toHaveLength(NEW_PASSWORD_MAX_LENGTH);
  });

  it("always holds a lowercase, an uppercase, a digit and a symbol, and passes the backend rule", () => {
    for (let i = 0; i < 300; i += 1) {
      const value = generatePassword();
      expect(value).toMatch(/[a-z]/);
      expect(value).toMatch(/[A-Z]/);
      expect(value).toMatch(/\d/);
      expect(PASSWORD_SYMBOLS.split("").some((symbol) => value.includes(symbol))).toBe(true);
      expect(value).toMatch(/^[A-Za-z\d@$!%*?&]+$/);
      expect(validateNewPassword(value)).toBeNull();
    }
  });

  it("draws from crypto.getRandomValues, not Math.random", () => {
    const math = vi.spyOn(Math, "random");
    const crypt = vi.spyOn(crypto, "getRandomValues");
    generatePassword();
    expect(crypt).toHaveBeenCalled();
    expect(math).not.toHaveBeenCalled();
    math.mockRestore();
    crypt.mockRestore();
  });

  it("differs between calls", () => {
    expect(new Set(Array.from({ length: 20 }, () => generatePassword())).size).toBe(20);
  });
});

describe("validateNewPassword", () => {
  it("accepts a password that meets the rule", () => {
    expect(validateNewPassword("Orion-Club-2026!")).toBeNull();
  });

  it("rejects short and long values first", () => {
    expect(validateNewPassword("Abcdef1!")).toBeNull();
    expect(validateNewPassword("Ab1!")).toBe("tooShort");
    expect(validateNewPassword("Abcde1!")).toBe("tooShort");
    expect(validateNewPassword(`Aa1!${"x".repeat(NEW_PASSWORD_MAX_LENGTH)}`)).toBe("tooLong");
  });

  it.each([
    ["no uppercase", "orion-club-2026!"],
    ["no lowercase", "ORION-CLUB-2026!"],
    ["no digit", "Orion-Club-Hoy!!"],
    ["no allowed symbol", "OrionClub2026abc"],
  ])("rejects %s as weak", (_label, value) => {
    expect(validateNewPassword(value)).toBe("weak");
  });

  it("accepts any symbol, the hyphen included", () => {
    expect(validateNewPassword("-OrionClub2026")).toBeNull();
  });
});
