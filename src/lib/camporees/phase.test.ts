import { describe, expect, it } from "vitest";
import { derivePhase, resolveCamporeePhase } from "./phase";

const base = { start_date: "2027-04-15", end_date: "2027-04-19" };

describe("derivePhase (fallback only)", () => {
  it("finished once the last day is over", () => {
    expect(derivePhase(base, "2027-04-20")).toBe("finished");
  });
  it("in progress on the first and last day", () => {
    expect(derivePhase(base, "2027-04-15")).toBe("in_progress");
    expect(derivePhase(base, "2027-04-19")).toBe("in_progress");
  });
  it("registration closed when closed manually", () => {
    expect(
      derivePhase({ ...base, club_registration_closed_at: "2027-03-01T10:00:00Z" }, "2027-03-02"),
    ).toBe("registration_closed");
  });
  it("registration closed when the deadline passed", () => {
    const input = { ...base, club_registration_deadline: "2027-03-10T23:59:00Z" };
    expect(derivePhase(input, "2027-03-10")).toBe("registration_open");
    expect(derivePhase(input, "2027-03-11")).toBe("registration_closed");
  });
  it("preparation while the opening date is in the future", () => {
    expect(derivePhase({ ...base, club_registration_opens_at: "2027-02-01T00:00:00Z" }, "2027-01-30")).toBe(
      "preparation",
    );
  });
  it("registration open by default", () => {
    expect(derivePhase(base, "2027-01-01")).toBe("registration_open");
  });
  it("manual close wins over a future opening", () => {
    expect(
      derivePhase(
        { ...base, club_registration_closed_at: "2027-01-01T00:00:00Z", club_registration_opens_at: "2027-02-01" },
        "2027-01-15",
      ),
    ).toBe("registration_closed");
  });
});

describe("resolveCamporeePhase", () => {
  it("trusts the API phase over the dates", () => {
    expect(resolveCamporeePhase({ ...base, phase: "preparation" }, "2027-04-16")).toBe("preparation");
  });
  it("falls back to the derived phase when missing or unknown", () => {
    expect(resolveCamporeePhase(base, "2027-04-16")).toBe("in_progress");
    expect(resolveCamporeePhase({ ...base, phase: "bogus" as never }, "2027-04-16")).toBe("in_progress");
  });
});
