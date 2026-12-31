import { describe, expect, it } from "vitest";

import { passwordRowStateOf, providerDisplayName } from "./sign-in-methods";

describe("passwordRowStateOf", () => {
  it("offers the reset when the person has a password", () => {
    expect(passwordRowStateOf(["password"])).toEqual({ kind: "reset" });
    expect(passwordRowStateOf(["password", "google"])).toEqual({ kind: "reset" });
  });

  it("offers the reset when the backend does not send the list (unknown)", () => {
    expect(passwordRowStateOf(undefined)).toEqual({ kind: "reset" });
  });

  it("names the providers of a Google or Apple only account", () => {
    expect(passwordRowStateOf(["google"])).toEqual({ kind: "social", providers: ["Google"] });
    expect(passwordRowStateOf(["apple", "google"])).toEqual({
      kind: "social",
      providers: ["Apple", "Google"],
    });
  });

  it("says there is no way in when the list is empty", () => {
    expect(passwordRowStateOf([])).toEqual({ kind: "noMethod" });
    expect(passwordRowStateOf([" "])).toEqual({ kind: "noMethod" });
  });
});

describe("providerDisplayName", () => {
  it("uses the brand name, or capitalizes an unknown provider", () => {
    expect(providerDisplayName("google")).toBe("Google");
    expect(providerDisplayName("apple")).toBe("Apple");
    expect(providerDisplayName("microsoft")).toBe("Microsoft");
  });
});
