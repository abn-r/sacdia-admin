import { describe, expect, it } from "vitest";
import {
  buildPersonalPatch,
  buildPersonalSchema,
  isRealDate,
  normalizeGender,
  toDateInput,
  type PersonalFormValues,
} from "./personal-form";

const messages = {
  required: "required",
  tooLong: "tooLong",
  invalidDate: "invalidDate",
  futureDate: "futureDate",
  baptismDateRequired: "baptismDateRequired",
};
const schema = buildPersonalSchema(messages, new Date(2026, 11, 8));

const base: PersonalFormValues = {
  name: "Mateo",
  paternal_last_name: "Herrera",
  maternal_last_name: "",
  birthday: "2012-03-04",
  gender: "M",
  baptism: false,
  baptism_date: "",
};

function issues(values: PersonalFormValues) {
  const result = schema.safeParse(values);
  return result.success
    ? []
    : result.error.issues.map((issue) => `${issue.path.join(".")}:${issue.message}`);
}

describe("personal data schema", () => {
  it("accepts a person who is not baptized and has no baptism date", () => {
    expect(issues(base)).toEqual([]);
  });

  it("requires the baptism date when baptized", () => {
    expect(issues({ ...base, baptism: true })).toEqual(["baptism_date:baptismDateRequired"]);
    expect(issues({ ...base, baptism: true, baptism_date: "2020-06-20" })).toEqual([]);
  });

  it("does not ask for the baptism date when not baptized", () => {
    expect(issues({ ...base, baptism: false, baptism_date: "" })).toEqual([]);
  });

  it("requires first and paternal last name, not the maternal one", () => {
    expect(issues({ ...base, name: "  ", paternal_last_name: "" })).toEqual([
      "name:required",
      "paternal_last_name:required",
    ]);
  });

  it("refuses impossible and future dates", () => {
    expect(issues({ ...base, birthday: "2017-02-31" })).toEqual(["birthday:invalidDate"]);
    expect(issues({ ...base, birthday: "2027-01-01" })).toEqual(["birthday:futureDate"]);
  });

  it("caps names at 100 characters", () => {
    expect(issues({ ...base, name: "a".repeat(101) })).toEqual(["name:tooLong"]);
  });
});

describe("buildPersonalPatch", () => {
  it("is empty when nothing changed", () => {
    expect(buildPersonalPatch(base, base)).toEqual({});
  });

  it("sends only the changed fields, trimmed", () => {
    expect(
      buildPersonalPatch({ ...base, name: " Mateo José ", gender: "F" }, base),
    ).toEqual({ name: "Mateo José", gender: "F" });
  });

  it("sends the baptism date together with baptism, never with baptism false", () => {
    expect(
      buildPersonalPatch({ ...base, baptism: true, baptism_date: "2020-06-20" }, base),
    ).toEqual({ baptism: true, baptism_date: "2020-06-20" });
    const baptized = { ...base, baptism: true, baptism_date: "2020-06-20" };
    expect(buildPersonalPatch({ ...baptized, baptism: false }, baptized)).toEqual({ baptism: false });
  });

  it("never sends email or phone", () => {
    const patch = buildPersonalPatch({ ...base, name: "Otro" }, base);
    expect(patch).not.toHaveProperty("email");
    expect(patch).not.toHaveProperty("phone");
  });
});

describe("helpers", () => {
  it("normalizes stored values", () => {
    expect(toDateInput("2012-03-04T00:00:00.000Z")).toBe("2012-03-04");
    expect(toDateInput(null)).toBe("");
    expect(normalizeGender("Femenino")).toBe("F");
    expect(normalizeGender("M")).toBe("M");
    expect(normalizeGender(undefined)).toBe("");
    expect(isRealDate("2024-02-29")).toBe(true);
    expect(isRealDate("2023-02-29")).toBe(false);
  });
});
