import { describe, expect, it } from "vitest";
import type { AuthUser } from "@/lib/auth/types";
import { canWriteCamporee, creatableCamporeeKinds, isCamporeeReadOnly } from "./territory";

function userWith(territory: Record<string, unknown> | undefined): Pick<AuthUser, "authorization"> {
  return { authorization: territory ? { territory } : {} } as unknown as Pick<AuthUser, "authorization">;
}
const t = (level: string, extra: Record<string, number | null> = {}) =>
  userWith({ level, division_id: null, union_id: null, local_field_id: null, ...extra });

const local = { kind: "local" as const, local_field_id: 4 };
const union = { kind: "union" as const, union_id: 2 };

describe("canWriteCamporee", () => {
  it("global and open territories write everything", () => {
    expect(canWriteCamporee(t("all"), local)).toBe(true);
    expect(canWriteCamporee(t("all"), union)).toBe(true);
    expect(canWriteCamporee(userWith(undefined), union)).toBe(true);
  });
  it("a local field writes only its own local camporees", () => {
    const user = t("local_field", { local_field_id: 4, union_id: 2 });
    expect(canWriteCamporee(user, local)).toBe(true);
    expect(canWriteCamporee(user, { kind: "local", local_field_id: 5 })).toBe(false);
    expect(canWriteCamporee(user, union)).toBe(false);
  });
  it("a union writes only its own union camporees", () => {
    const user = t("union", { union_id: 2 });
    expect(canWriteCamporee(user, union)).toBe(true);
    expect(canWriteCamporee(user, { kind: "union", union_id: 3 })).toBe(false);
    expect(canWriteCamporee(user, local)).toBe(false);
  });
  it("division and unconfigured do not write", () => {
    expect(canWriteCamporee(t("division", { division_id: 1 }), union)).toBe(false);
    expect(canWriteCamporee(t("unconfigured"), local)).toBe(false);
  });
  it("camporees.manage_territory writes every camporee it sees, whatever its tier", () => {
    const admin = {
      authorization: {
        territory: { level: "union", division_id: null, union_id: 2, local_field_id: null },
        capabilities: ["camporees.manage_territory"],
      },
    } as unknown as Pick<AuthUser, "authorization">;
    expect(canWriteCamporee(admin, local)).toBe(true);
    expect(canWriteCamporee(admin, { kind: "union", union_id: 3 })).toBe(true);
    expect(creatableCamporeeKinds(admin)).toEqual(["local", "union"]);
  });
  it("missing owner ids never match", () => {
    expect(canWriteCamporee(t("local_field", { local_field_id: 4 }), { kind: "local" })).toBe(false);
  });
});

describe("creatableCamporeeKinds", () => {
  it("maps territory to kinds", () => {
    expect(creatableCamporeeKinds(t("all"))).toEqual(["local", "union"]);
    expect(creatableCamporeeKinds(t("local_field", { local_field_id: 4 }))).toEqual(["local"]);
    expect(creatableCamporeeKinds(t("union", { union_id: 2 }))).toEqual(["union"]);
    expect(creatableCamporeeKinds(t("division", { division_id: 1 }))).toEqual([]);
  });
});

describe("isCamporeeReadOnly", () => {
  const user = (level: string, capabilities: string[] = []) =>
    ({ authorization: { territory: { level }, capabilities } }) as unknown as Parameters<typeof isCamporeeReadOnly>[0];

  it("is true for the Division, with or without its territory configured", () => {
    expect(isCamporeeReadOnly(user("division"))).toBe(true);
    expect(isCamporeeReadOnly(user("unconfigured"))).toBe(true);
  });

  it("is false for Union, Field and whoever manages every territory", () => {
    expect(isCamporeeReadOnly(user("union"))).toBe(false);
    expect(isCamporeeReadOnly(user("local_field"))).toBe(false);
    expect(isCamporeeReadOnly(user("division", ["camporees.manage_territory"]))).toBe(false);
  });
});
