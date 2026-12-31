import { describe, expect, it } from "vitest";
import type { MaterialCollectionItem } from "@/lib/types/materials";
import {
  centavosToPesos,
  collectionSummary,
  pesosToCentavos,
  shortFieldName,
  validateDelivery,
  validateOverride,
} from "./collection-state";

describe("validateOverride", () => {
  it("asks for bank, holder and an 18-digit CLABE", () => {
    expect(validateOverride({ bank: " ", holder: "", clabe: "" })).toEqual({
      bank: { key: "bankRequired" },
      holder: { key: "holderRequired" },
      clabe: { key: "clabeEmpty" },
    });
    expect(validateOverride({ bank: "Banco Orión", holder: "Mateo Herrera", clabe: "0121 8000 1234" })).toEqual({
      clabe: { key: "clabeLength", count: 12 },
    });
    expect(validateOverride({ bank: "Banco Orión", holder: "Mateo Herrera", clabe: "012 180 00123456789 1" })).toEqual({});
  });
});

describe("delivery", () => {
  it("turns pesos into centavos and back", () => {
    expect(pesosToCentavos("85")).toBe(8500);
    expect(pesosToCentavos("$85.5")).toBe(8550);
    expect(pesosToCentavos("1,250.75")).toBe(125075);
    expect(pesosToCentavos("-3")).toBeNull();
    expect(pesosToCentavos("3.555")).toBeNull();
    expect(centavosToPesos(8550)).toBe("85.50");
    expect(centavosToPesos(9000)).toBe("90");
  });

  it("a pickup address, when given, is 10 characters or more", () => {
    expect(validateDelivery({ shipping: "90", pickup: "" })).toEqual({});
    expect(validateDelivery({ shipping: "x", pickup: "Calle 1" })).toEqual({
      shipping: "shippingInvalid",
      pickup: "pickupShort",
    });
  });
});

describe("collectionSummary", () => {
  it("counts ready fields and names those without an account", () => {
    const item = (name: string, status: "ready" | "missing") =>
      ({ local_field: { local_field_id: name.length, name }, account_status: status }) as MaterialCollectionItem;
    expect(collectionSummary([item("Campo Orión", "missing"), item("Campo Norte", "ready")])).toEqual({
      ready: 1,
      total: 2,
      missing: ["Campo Orión"],
    });
  });

  it("drops the «Campo» prefix for the title", () => {
    expect(shortFieldName("Campo Orión")).toBe("Orión");
    expect(shortFieldName("Misión Norte")).toBe("Misión Norte");
  });
});
