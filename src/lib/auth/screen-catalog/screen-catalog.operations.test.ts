import { describe, expect, it } from "vitest";

import { buildUser } from "@/lib/auth/testing/auth-user-fixture";

import {
  SCREEN_CATALOG,
  canCapability,
  canViewScreen,
  getCapability,
  getScreen,
  resolveScreenPath,
} from "./index";


describe("finances", () => {
  it("lets a permission holder create without a named global role", () => {
    expect(
      canCapability(buildUser(["pastor"], ["finances:create"]), "finances", "create"),
    ).toBe(true);
  });

  it("hides create when the role has no finances:create", () => {
    expect(
      canCapability(buildUser(["director-lf"], ["finances:read"]), "finances", "create"),
    ).toBe(false);
  });

  it("does not teach the screen from a write key", () => {
    expect(canViewScreen(buildUser(["director-lf"], ["finances:create"]), "finances")).toBe(
      false,
    );
    expect(canViewScreen(buildUser(["director-lf"], ["finances:read"]), "finances")).toBe(
      true,
    );
  });

  it("gates update and delete on their own keys", () => {
    const reader = buildUser(["director-lf"], ["finances:read"]);
    expect(canCapability(reader, "finances", "update")).toBe(false);
    expect(canCapability(reader, "finances", "delete")).toBe(false);
    expect(
      canCapability(
        buildUser(["director-lf"], ["finances:read", "finances:update"]),
        "finances",
        "update",
      ),
    ).toBe(true);
    expect(
      canCapability(
        buildUser(["director-lf"], ["finances:read", "finances:delete"]),
        "finances",
        "delete",
      ),
    ).toBe(true);
  });
});

describe("club-inventory", () => {
  it("lets a permission holder create without a named global role", () => {
    expect(
      canCapability(
        buildUser(["pastor"], ["inventory:create"]),
        "club-inventory",
        "create",
      ),
    ).toBe(true);
  });

  it("hides create when the role has no inventory:create", () => {
    expect(
      canCapability(
        buildUser(["director-lf"], ["inventory:read"]),
        "club-inventory",
        "create",
      ),
    ).toBe(false);
  });

  it("does not teach the screen from a write key", () => {
    expect(
      canViewScreen(buildUser(["director-lf"], ["inventory:create"]), "club-inventory"),
    ).toBe(false);
    expect(
      canViewScreen(buildUser(["director-lf"], ["inventory:read"]), "club-inventory"),
    ).toBe(true);
  });

  it("gates update and delete on their own keys", () => {
    const reader = buildUser(["director-lf"], ["inventory:read"]);
    expect(canCapability(reader, "club-inventory", "update")).toBe(false);
    expect(canCapability(reader, "club-inventory", "delete")).toBe(false);
    expect(
      canCapability(
        buildUser(["director-lf"], ["inventory:read", "inventory:update"]),
        "club-inventory",
        "update",
      ),
    ).toBe(true);
    expect(
      canCapability(
        buildUser(["director-lf"], ["inventory:read", "inventory:delete"]),
        "club-inventory",
        "delete",
      ),
    ).toBe(true);
  });
});

describe("insurance-by-section", () => {
  it("opens with insurance:read and declares no capabilities (the panel only reads)", () => {
    expect(
      canViewScreen(buildUser(["director-lf"], ["insurance:read"]), "insurance-by-section"),
    ).toBe(true);
    expect(
      canViewScreen(buildUser(["director-lf"], ["insurance:create"]), "insurance-by-section"),
    ).toBe(false);
    const screen = SCREEN_CATALOG.find((item) => item.id === "insurance-by-section");
    expect(screen?.capabilities).toEqual([]);
  });
});

describe("insurance-config", () => {
  it("opens the price table with insurance:read and edits with insurance:configure", () => {
    const reader = buildUser(["director-union"], ["insurance:read"]);
    expect(canViewScreen(reader, "insurance-config")).toBe(true);
    expect(canCapability(reader, "insurance-config", "configure")).toBe(false);

    const configurer = buildUser(["director-lf"], ["insurance:read", "insurance:configure"]);
    expect(canViewScreen(configurer, "insurance-config")).toBe(true);
    expect(canCapability(configurer, "insurance-config", "configure")).toBe(true);
  });

  it("no longer carries the payment instructions capability", () => {
    const admin = buildUser(["admin"], ["insurance:read", "field-payment-orders:configure"]);
    expect(
      canCapability(admin, "insurance-config", "configure_payment_instructions"),
    ).toBe(false);
  });

  it("hides the screen without insurance:read", () => {
    expect(
      canViewScreen(buildUser(["director-lf"], ["field-payment-orders:configure"]), "insurance-config"),
    ).toBe(false);
  });
});

describe("payment-orders tabs", () => {
  it("no longer has a pending-obligations tab", () => {
    expect(
      canViewScreen(buildUser(["director-lf"], ["materiales:read"]), "payment-orders"),
    ).toBe(false);
  });

  it("opens orders from field-payment-orders:read or :review", () => {
    expect(
      canCapability(
        buildUser(["director-lf"], ["field-payment-orders:read"]),
        "payment-orders",
        "orders",
      ),
    ).toBe(true);
    expect(
      canCapability(
        buildUser(["director-lf"], ["field-payment-orders:review"]),
        "payment-orders",
        "orders",
      ),
    ).toBe(true);
    expect(
      canCapability(
        buildUser(["director-lf"], ["camporee-orders:read"]),
        "payment-orders",
        "orders",
      ),
    ).toBe(false);
  });

  it("does not open for insurance:read alone and has no reassignments tab", () => {
    expect(
      canViewScreen(buildUser(["director-lf"], ["insurance:read"]), "payment-orders"),
    ).toBe(false);
    const screen = SCREEN_CATALOG.find((item) => item.id === "payment-orders");
    expect(screen?.capabilities.map((capability) => capability.id)).toEqual([
      "orders",
      "configure_payment_instructions",
    ]);
  });

  it("gates the payment instructions action on field-payment-orders:configure", () => {
    const configurer = buildUser(
      ["director-lf"],
      ["field-payment-orders:read", "field-payment-orders:configure"],
    );
    expect(
      canCapability(configurer, "payment-orders", "configure_payment_instructions"),
    ).toBe(true);
    const reader = buildUser(["director-union"], ["field-payment-orders:read"]);
    expect(
      canCapability(reader, "payment-orders", "configure_payment_instructions"),
    ).toBe(false);
  });
});

describe("resources", () => {
  it("gates list verbs on their own keys", () => {
    const reader = buildUser(["director-lf"], ["resources:read"]);
    expect(canViewScreen(reader, "resources-list")).toBe(true);
    expect(canCapability(reader, "resources-list", "create")).toBe(false);
    expect(
      canCapability(
        buildUser(["director-lf"], ["resources:create"]),
        "resources-list",
        "create",
      ),
    ).toBe(true);
    expect(
      canCapability(
        buildUser(["director-lf"], ["resources:update"]),
        "resources-list",
        "update",
      ),
    ).toBe(true);
    expect(
      canCapability(
        buildUser(["director-lf"], ["resources:delete"]),
        "resources-list",
        "delete",
      ),
    ).toBe(true);
  });

  it("gates «Eliminados» and «Restaurar» on resources:delete, panel only", () => {
    expect(canCapability(buildUser(["director-lf"], ["resources:read"]), "resources-list", "restore")).toBe(false);
    expect(
      canCapability(buildUser(["director-lf"], ["resources:read", "resources:delete"]), "resources-list", "restore"),
    ).toBe(true);
    const restore = getCapability("resources-list", "restore");
    expect(restore?.surfaces).toEqual(["admin"]);
  });

  it("opens categories as a sheet of the resources page", () => {
    const screen = getScreen("resources-categories");
    expect(screen && resolveScreenPath(screen)).toBe("/dashboard/resources");
  });

  it("gates category verbs on resource_categories:*", () => {
    const reader = buildUser(["admin"], ["resource_categories:read"]);
    expect(canViewScreen(reader, "resources-categories")).toBe(true);
    expect(canCapability(reader, "resources-categories", "create")).toBe(false);
    expect(
      canCapability(
        buildUser(["admin"], ["resource_categories:create"]),
        "resources-categories",
        "create",
      ),
    ).toBe(true);
  });
});
