import { describe, expect, it } from "vitest";

import type { SystemConfig } from "@/lib/api/system-config";

import {
  configControl,
  controlFor,
  dormantBecause,
  effectDescriptor,
  groupByTopic,
  matchesQuery,
  messageId,
  resolveConfigType,
  sortHistory,
  summarizeVariables,
  toggleFieldInList,
  topicOf,
  validateConfigValue,
  validateVariable,
} from "./variables";

const cfg = (config_key: string, config_value: string, extra: Partial<SystemConfig> = {}): SystemConfig => ({
  config_key,
  config_value,
  ...extra,
});

describe("resolveConfigType (D1)", () => {
  it("prefers meta.type, then config_type, then the old value_type", () => {
    expect(
      resolveConfigType(cfg("a", "1", { meta: { type: "integer" }, config_type: "number" })),
    ).toBe("integer");
    expect(resolveConfigType(cfg("a", "1", { config_type: "boolean" }))).toBe("boolean");
    expect(resolveConfigType(cfg("a", "1", { value_type: "json" }))).toBe("json");
    expect(resolveConfigType(cfg("a", "1"))).toBeNull();
  });

  it("reads the control from config_type when the API sends no meta", () => {
    expect(configControl(cfg("a", "true", { config_type: "boolean" }))).toBe("boolean");
    expect(configControl(cfg("a", "7", { config_type: "integer" }))).toBe("number");
  });
});

describe("controlFor", () => {
  it("maps the value type to a control", () => {
    expect(controlFor("boolean")).toBe("boolean");
    expect(controlFor("number")).toBe("number");
    expect(controlFor("integer")).toBe("number");
    expect(controlFor("enum")).toBe("enum");
    expect(controlFor("field_list")).toBe("fieldList");
    expect(controlFor("JSON")).toBe("json");
    expect(controlFor("string")).toBe("text");
    expect(controlFor(null)).toBe("text");
    expect(controlFor(undefined)).toBe("text");
    expect(controlFor("something-new")).toBe("text");
  });
});

describe("validateVariable", () => {
  it("validates numbers with range and integer rules", () => {
    expect(validateVariable("number", "7")).toBeNull();
    expect(validateVariable("number", "2.5")).toBeNull();
    expect(validateVariable("number", "")).toBe("required");
    expect(validateVariable("number", "siete")).toBe("number");
    expect(validateVariable("number", "2.5", { integer: true })).toBe("integer");
    expect(validateVariable("number", "0", { min: 1, max: 28 })).toBe("range");
    expect(validateVariable("number", "29", { min: 1, max: 28 })).toBe("range");
    expect(validateVariable("number", "28", { min: 1, max: 28 })).toBeNull();
  });

  it("validates enum options", () => {
    const rules = { options: ["self_only", "hidden"] };
    expect(validateVariable("enum", "hidden", rules)).toBeNull();
    expect(validateVariable("enum", "all", rules)).toBe("option");
    expect(validateVariable("enum", "", rules)).toBe("required");
  });

  it("validates field lists and json", () => {
    expect(validateVariable("fieldList", "[4,7]")).toBeNull();
    expect(validateVariable("fieldList", "[]")).toBeNull();
    expect(validateVariable("fieldList", '["a"]')).toBe("fieldList");
    expect(validateVariable("json", '{"a":[1,2]}')).toBeNull();
    expect(validateVariable("json", "{a:1}")).toBe("json");
    expect(validateVariable("json", "  ")).toBe("required");
  });

  it("requires text and accepts any boolean", () => {
    expect(validateVariable("text", "  ")).toBe("required");
    expect(validateVariable("text", "Mateo")).toBeNull();
    expect(validateVariable("boolean", "true")).toBeNull();
  });

  it("uses the range published in meta", () => {
    const day = cfg("reports.auto_generate_day", "5", {
      meta: { type: "integer", min: 1, max: 28 },
    });
    expect(validateConfigValue(day, "5")).toBeNull();
    expect(validateConfigValue(day, "31")).toBe("range");
    expect(validateConfigValue(day, "1.5")).toBe("integer");
  });
});

describe("toggleFieldInList", () => {
  it("adds and removes ids keeping them sorted", () => {
    expect(toggleFieldInList("[7]", 4)).toBe("[4,7]");
    expect(toggleFieldInList("[4,7]", 4)).toBe("[7]");
    expect(toggleFieldInList("garbage", 4)).toBe("[4]");
  });
});

describe("topics", () => {
  it("takes the topic from meta and falls back to the key prefix", () => {
    expect(topicOf(cfg("x", "1", { meta: { type: "integer", topic: "finance" } }))).toBe("finance");
    expect(topicOf(cfg("member_ranking.top_n", "5"))).toBe("ranking");
    expect(topicOf(cfg("scoring.category_max_points_cap", "20"))).toBe("ranking");
    expect(topicOf(cfg("mystery.key", "1"))).toBe("other");
  });

  it("groups in product order and keeps the API order inside a topic", () => {
    const groups = groupByTopic([
      cfg("notifications.category_settings", "{}"),
      cfg("reports.b", "1"),
      cfg("investiture.a", "1"),
      cfg("reports.a", "1"),
      cfg("zzz", "1"),
    ]);
    expect(groups.map((g) => g.topic)).toEqual(["investiture", "reports", "notifications", "other"]);
    expect(groups[1]?.configs.map((c) => c.config_key)).toEqual(["reports.b", "reports.a"]);
  });
});

describe("dormantBecause", () => {
  const values: Record<string, string> = {
    "reports.auto_generate_enabled": "false",
    "member_ranking.member_visibility": "self_and_top_n",
  };
  const valueOf = (key: string) => values[key];

  it("flags the day while generation is off", () => {
    expect(dormantBecause("reports.auto_generate_day", valueOf)?.reason).toBe("off");
  });

  it("clears when the draft of the parent turns it on", () => {
    expect(
      dormantBecause("reports.auto_generate_day", (k) =>
        k === "reports.auto_generate_enabled" ? "true" : undefined,
      ),
    ).toBeNull();
  });

  it("flags top_n unless visibility shows the first ones", () => {
    expect(dormantBecause("member_ranking.top_n", valueOf)).toBeNull();
    expect(
      dormantBecause("member_ranking.top_n", () => "self_only")?.reason,
    ).toBe("notTopN");
  });

  it("ignores variables without a dependency or whose parent is missing", () => {
    expect(dormantBecause("reports.other", valueOf)).toBeNull();
    expect(dormantBecause("reports.auto_generate_day", () => undefined)).toBeNull();
  });
});

describe("summarizeVariables", () => {
  it("counts the variables and finds the latest change", () => {
    const summary = summarizeVariables([
      cfg("a", "1"),
      cfg("b", "1", {
        last_change: { at: "2026-10-30T18:22:00Z", actor_user_id: "u1", actor_name: "Mateo" },
      }),
      cfg("c", "1", {
        last_change: { at: "2026-11-12T16:40:00Z", actor_user_id: "u2", actor_name: "Rebeca" },
      }),
    ]);
    expect(summary.total).toBe(3);
    expect(summary.lastChange).toEqual({ key: "c", at: "2026-11-12T16:40:00Z", actorName: "Rebeca" });
  });

  it("has no last change when nobody changed anything", () => {
    expect(summarizeVariables([cfg("a", "1")]).lastChange).toBeNull();
  });
});

describe("effectDescriptor and messageId", () => {
  it("picks the sentence that follows the value", () => {
    const on = cfg("reports.auto_generate_enabled", "true", { meta: { type: "boolean" } });
    expect(effectDescriptor(on, "true").path).toBe("effectOn");
    expect(effectDescriptor(on, "false").path).toBe("effectOff");

    const visibility = cfg("member_ranking.member_visibility", "hidden", { meta: { type: "enum" } });
    expect(effectDescriptor(visibility, "hidden")).toEqual({
      path: "effect.hidden",
      values: { value: "hidden" },
    });

    const fields = cfg("field_payment_orders_v1", "[4, 7]", { meta: { type: "field_list" } });
    expect(effectDescriptor(fields, "[4,7]")).toEqual({ path: "effect", values: { count: 2 } });

    const days = cfg("reports.auto_generate_day", "5", { meta: { type: "integer" } });
    expect(effectDescriptor(days, " 9 ")).toEqual({ path: "effect", values: { value: "9" } });
  });

  it("turns dotted keys into message ids", () => {
    expect(messageId("reports.auto_generate_day")).toBe("reports_auto_generate_day");
  });
});

describe("matchesQuery / sortHistory", () => {
  it("matches any word of the haystack, ignoring case", () => {
    expect(matchesQuery(["Generar informes", "reports.auto"], "INFORMES")).toBe(true);
    expect(matchesQuery(["Generar informes"], "camporee")).toBe(false);
    expect(matchesQuery(["x"], "  ")).toBe(true);
  });

  it("keeps history newest first", () => {
    const sorted = sortHistory([
      { at: "2026-01-01T00:00:00Z", before: "1", after: "2" },
      { at: "2026-03-01T00:00:00Z", before: "2", after: "3" },
    ]);
    expect(sorted.map((e) => e.after)).toEqual(["3", "2"]);
  });
});
