import { describe, expect, it } from "vitest";
import enMessages from "../../../messages/en.json";
import esMessages from "../../../messages/es.json";
import frMessages from "../../../messages/fr.json";
import ptBRMessages from "../../../messages/pt-BR.json";
import { PERMISSION_KEYS } from "@/lib/auth/generated/permission-keys";
import {
  PERMISSION_AREAS,
  areaOfResource,
  buildPermissionRows,
  computeRisks,
  diffSets,
  groupRowsByArea,
  hasRisks,
  isDestructivePermission,
  isSensitivePermission,
  safeRows,
  splitPermissionKey,
} from "./permission-areas";

const perm = (name: string, active = true) => ({ permission_id: `id-${name}`, permission_name: name, active });

describe("permission keys", () => {
  it("splits resource and action at the first colon", () => {
    expect(splitPermissionKey("clubs:read")).toEqual({ resource: "clubs", action: "read" });
    expect(splitPermissionKey("weird")).toEqual({ resource: "weird", action: "" });
  });

  it("flags delete-type and sensitive keys", () => {
    expect(isDestructivePermission("units:delete")).toBe(true);
    expect(isDestructivePermission("club_roles:revoke")).toBe(true);
    expect(isDestructivePermission("units:read")).toBe(false);
    expect(isSensitivePermission("health:read")).toBe(true);
    expect(isSensitivePermission("clubs:read")).toBe(false);
  });

  it("puts unknown resources in the other area", () => {
    expect(areaOfResource("clubs")).toBe("clubs");
    expect(areaOfResource("brand_new")).toBe("other");
  });
});

describe("grouping", () => {
  it("orders by area, resource and read/create/update/delete, leaving inactive keys out", () => {
    const rows = buildPermissionRows([
      perm("roles:read"),
      perm("clubs:delete"),
      perm("clubs:read"),
      perm("units:read"),
      perm("clubs:update"),
      perm("clubs:create"),
      perm("old:read", false),
    ]);
    expect(rows.map((r) => r.key)).toEqual([
      "clubs:read",
      "clubs:create",
      "clubs:update",
      "clubs:delete",
      "units:read",
      "roles:read",
    ]);
    const groups = groupRowsByArea(rows);
    expect(groups.map((g) => g.id)).toEqual(["clubs", "admin"]);
    expect(groups[0]?.resources.map((r) => r.resource)).toEqual(["clubs", "units"]);
    expect(safeRows(groups[0]!.rows).map((r) => r.key)).not.toContain("clubs:delete");
  });
});

describe("review risks", () => {
  const rows = buildPermissionRows([perm("health:read"), perm("units:delete"), perm("roles:read"), perm("clubs:read")]);
  const byId = new Map(rows.map((r) => [r.id, r]));

  it("diffs sets by id", () => {
    expect(diffSets(new Set(["a", "b"]), new Set(["b", "c"]))).toEqual({ added: ["c"], removed: ["a"] });
  });

  it("calls out sensitive gains, delete gains and emptied areas", () => {
    const risks = computeRisks(byId, new Set(["id-roles:read", "id-clubs:read"]), new Set(["id-health:read", "id-units:delete", "id-clubs:read"]));
    expect(risks.sensitiveGained.map((r) => r.key)).toEqual(["health:read"]);
    expect(risks.deleteGained.map((r) => r.key)).toEqual(["units:delete"]);
    expect(risks.areasEmptied).toEqual(["admin"]);
    expect(hasRisks(risks)).toBe(true);
  });

  it("has no risks for a harmless change", () => {
    const risks = computeRisks(byId, new Set(["id-clubs:read"]), new Set(["id-clubs:read", "id-roles:read"]));
    expect(hasRisks(risks)).toBe(false);
  });
});

describe("labels cover the seeded catalog", () => {
  const locales = [
    ["es", esMessages],
    ["en", enMessages],
    ["fr", frMessages],
    ["pt-BR", ptBRMessages],
  ] as const;

  it.each(locales)("%s names every area, resource and action", (_locale, messages) => {
    const labels = messages.admin.roles.labels as {
      areas: Record<string, string>;
      resources: Record<string, string>;
      actions: Record<string, string>;
    };
    const resources = new Set(PERMISSION_KEYS.map((key) => splitPermissionKey(key).resource));
    const actions = new Set(PERMISSION_KEYS.map((key) => splitPermissionKey(key).action));
    expect([...resources].filter((r) => !labels.resources[r])).toEqual([]);
    expect([...actions].filter((a) => !labels.actions[a])).toEqual([]);
    expect([...PERMISSION_AREAS.map((a) => a.id), "other"].filter((a) => !labels.areas[a])).toEqual([]);
  });

  it("places every seeded resource in a known area", () => {
    const unknown = [...new Set(PERMISSION_KEYS.map((key) => splitPermissionKey(key).resource))].filter(
      (r) => areaOfResource(r) === "other",
    );
    expect(unknown).toEqual([]);
  });
});
