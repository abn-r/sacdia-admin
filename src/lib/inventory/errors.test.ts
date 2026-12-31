import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/client";
import { describeInventoryError, isInventoryScopeMissing } from "./errors";

describe("inventory errors of an account without territory", () => {
  it.each(["ADMIN_USER_SCOPE_MISSING", "INVENTORY_TERRITORY_REQUIRED"])("%s explains the missing territory", (code) => {
    const error = new ApiError("Forbidden", 403, { code });
    expect(isInventoryScopeMissing(error)).toBe(true);
    expect(describeInventoryError(error)).toBe("scopeMissing");
  });

  it("any other 403 stays a permission problem", () => {
    const error = new ApiError("Forbidden", 403, { code: "FORBIDDEN" });
    expect(isInventoryScopeMissing(error)).toBe(false);
    expect(describeInventoryError(error)).toBe("forbidden");
  });
});
