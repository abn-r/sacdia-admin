import { describe, expect, it } from "vitest";
import {
  REVIEW_REASON_MAX,
  REVIEW_REASON_MIN,
  isValidReviewReason,
  validateReviewReason,
} from "./reason";

describe("review reason", () => {
  it("uses 5-500", () => {
    expect(REVIEW_REASON_MIN).toBe(5);
    expect(REVIEW_REASON_MAX).toBe(500);
  });

  it("rejects whitespace-only and short text on the trimmed length", () => {
    expect(validateReviewReason("     ")).toBe("too_short");
    expect(validateReviewReason("  abcd  ")).toBe("too_short");
    expect(validateReviewReason("")).toBe("too_short");
  });

  it("accepts the bounds", () => {
    expect(isValidReviewReason("abcde")).toBe(true);
    expect(isValidReviewReason("a".repeat(500))).toBe(true);
    expect(validateReviewReason("a".repeat(501))).toBe("too_long");
  });
});
