import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/client";
import { describeMaterialsError, isNotFound, isScopeMissing, materialsErrorCode } from "./errors";

const lines = [{ product_id: "prod-panoleta", variant_option_id: null, name: "Pañoleta de Conquistadores" }];

describe("Materiales error mapping", () => {
  it("reads the code from AppException and from legacy details", () => {
    expect(materialsErrorCode(new ApiError("x", 422, { code: "MATERIALS_COLLECTION_ACCOUNT_MISSING" }))).toBe(
      "MATERIALS_COLLECTION_ACCOUNT_MISSING",
    );
    expect(materialsErrorCode(new ApiError("x", 409, { details: { code: "insufficient_stock" } }))).toBe(
      "insufficient_stock",
    );
    expect(materialsErrorCode(new Error("x"))).toBeNull();
  });

  it("409 insufficient_stock names product, available and required inside the approve dialog", () => {
    const error = new ApiError("x", 409, {
      details: {
        code: "insufficient_stock",
        details: [{ product_id: "prod-panoleta", variant_option_id: null, required: 12, available: 4 }],
      },
    });
    expect(describeMaterialsError(error, "approve", lines)).toEqual({
      key: "insufficientStock",
      values: { product: "Pañoleta de Conquistadores", available: 4, required: 12 },
    });
  });

  it("a production 409 without details still says the stock ran out", () => {
    expect(describeMaterialsError(new ApiError("x", 409, { message: "Insufficient stock" }), "approve", lines)).toEqual({
      key: "insufficientStockGeneric",
    });
  });

  it("422 without account is the D9 state", () => {
    expect(
      describeMaterialsError(new ApiError("x", 422, { code: "MATERIALS_COLLECTION_ACCOUNT_MISSING" }), "approve"),
    ).toEqual({ key: "accountMissing" });
  });

  it("403 ADMIN_USER_SCOPE_MISSING is the territory-unconfigured state", () => {
    const error = new ApiError("x", 403, { code: "ADMIN_USER_SCOPE_MISSING" });
    expect(isScopeMissing(error)).toBe(true);
    expect(describeMaterialsError(error, "load")).toEqual({ key: "scopeMissing" });
    expect(isScopeMissing(new ApiError("x", 403, { code: "FORBIDDEN" }))).toBe(false);
  });

  it("404 is «No existe ese pedido o no es de tu territorio.»", () => {
    const error = new ApiError("x", 404, {});
    expect(isNotFound(error)).toBe(true);
    expect(describeMaterialsError(error, "load")).toEqual({ key: "notFound" });
  });

  it("falls back on the status per action", () => {
    expect(describeMaterialsError(new ApiError("x", 422, {}), "refund")).toEqual({ key: "refundNotPending" });
    expect(describeMaterialsError(new ApiError("x", 422, {}), "deliver")).toEqual({ key: "stateChanged" });
    expect(describeMaterialsError(new ApiError("x", 400, {}), "cancel")).toEqual({ key: "cancelReasonTooShort" });
    expect(describeMaterialsError(new ApiError("x", 400, {}), "receiptReject")).toEqual({ key: "rejectReasonInvalid" });
    expect(describeMaterialsError(new ApiError("x", 403, {}), "approve")).toEqual({ key: "forbidden" });
    expect(describeMaterialsError(new ApiError("x", 0, {}), "approve")).toEqual({ key: "offline" });
    expect(describeMaterialsError(new Error("boom"), "approve")).toEqual({ key: "generic" });
  });

  it("catalog codes: negative stock, missing option, shared category", () => {
    expect(describeMaterialsError(new ApiError("x", 422, { code: "MATERIALS_STOCK_NEGATIVE" }), "stock")).toEqual({
      key: "stockNegative",
    });
    expect(describeMaterialsError(new ApiError("x", 422, { code: "MATERIALS_VARIANT_REQUIRED" }), "stock")).toEqual({
      key: "variantRequired",
    });
    expect(describeMaterialsError(new ApiError("x", 403, { code: "MATERIALS_CATEGORY_SHARED" }), "category")).toEqual({
      key: "categoryShared",
    });
    expect(
      describeMaterialsError(new ApiError("x", 409, { details: { code: "has_open_orders" } }), "product"),
    ).toEqual({ key: "hasOpenOrders" });
  });

  it("catalog and collection fall back to the status when production drops the legacy code", () => {
    expect(describeMaterialsError(new ApiError("x", 400, {}), "stock")).toEqual({ key: "stockQtyInvalid" });
    expect(describeMaterialsError(new ApiError("x", 404, {}), "stock")).toEqual({ key: "productNotFound" });
    expect(describeMaterialsError(new ApiError("x", 409, {}), "product")).toEqual({ key: "hasOpenOrders" });
    expect(describeMaterialsError(new ApiError("x", 409, {}), "category")).toEqual({ key: "categoryInUse" });
    expect(describeMaterialsError(new ApiError("x", 404, {}), "category")).toEqual({ key: "categoryNotFound" });
    expect(describeMaterialsError(new ApiError("x", 400, {}), "collection")).toEqual({ key: "overrideIncomplete" });
    expect(describeMaterialsError(new ApiError("x", 404, {}), "collection")).toEqual({ key: "fieldNotFound" });
    expect(
      describeMaterialsError(new ApiError("x", 400, { details: { code: "local_field_id_required" } }), "collection"),
    ).toEqual({ key: "localFieldRequired" });
  });

  it("orders keep their own 404", () => {
    expect(describeMaterialsError(new ApiError("x", 404, {}), "load")).toEqual({ key: "notFound" });
  });
});
