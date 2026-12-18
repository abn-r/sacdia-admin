import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/client";

import { extractCatalogConflict, isInUseCode } from "./conflict";

describe("extractCatalogConflict", () => {
  it("reads the code and the dependants count from details", () => {
    const error = new ApiError("conflict", 409, {
      code: "ADMIN_LOCAL_FIELD_HAS_ACTIVE_DISTRICTS",
      details: { count: 20 },
    });
    expect(extractCatalogConflict(error)).toEqual({
      code: "ADMIN_LOCAL_FIELD_HAS_ACTIVE_DISTRICTS",
      count: 20,
    });
  });

  it("reads the extras from the body's data (what the backend sends)", () => {
    const error = new ApiError("conflict", 409, {
      code: "ADMIN_CHURCH_HAS_ACTIVE_CLUBS",
      data: { id: 7, count: 4 },
    });
    expect(extractCatalogConflict(error)).toEqual({ code: "ADMIN_CHURCH_HAS_ACTIVE_CLUBS", count: 4 });
    const parent = new ApiError("conflict", 409, {
      code: "ADMIN_CATALOG_PARENT_INACTIVE",
      data: { id: 7, parent: "local_fields", parentId: 3 },
    });
    expect(extractCatalogConflict(parent)).toEqual({
      code: "ADMIN_CATALOG_PARENT_INACTIVE",
      parent: "local_fields",
      parentId: 3,
    });
  });

  it("reads a nested error envelope and the inactive parent", () => {
    const error = new ApiError("conflict", 409, {
      error: {
        code: "ADMIN_CATALOG_PARENT_INACTIVE",
        details: { parent: "unions", parentId: 4 },
      },
    });
    expect(extractCatalogConflict(error)).toEqual({
      code: "ADMIN_CATALOG_PARENT_INACTIVE",
      parent: "unions",
      parentId: 4,
    });
  });

  it("accepts every in-use guard, not only the territory ones", () => {
    const error = new ApiError("conflict", 409, { code: "ADMIN_ALLERGY_IN_USE", data: { id: 3, count: 5 } });
    expect(extractCatalogConflict(error)).toEqual({ code: "ADMIN_ALLERGY_IN_USE", count: 5 });
    expect(isInUseCode("ADMIN_CAMPOREE_EVENT_TYPE_IN_USE")).toBe(true);
    expect(isInUseCode("ADMIN_UNION_HAS_ACTIVE_LOCAL_FIELDS")).toBe(true);
    expect(isInUseCode("ADMIN_CHURCH_NAME_CONFLICT")).toBe(false);
  });

  it("ignores other statuses, other codes and non-API errors", () => {
    expect(extractCatalogConflict(new ApiError("x", 403, { code: "ADMIN_CATALOG_STATUS_FORBIDDEN" }))).toBeUndefined();
    expect(extractCatalogConflict(new ApiError("x", 409, { code: "ADMIN_CHURCH_NAME_CONFLICT" }))).toBeUndefined();
    expect(extractCatalogConflict(new Error("boom"))).toBeUndefined();
  });
});
