import { describe, expect, it } from "vitest";
import type { AutoSendRow, ManualSendRow, NotificationSendsDay } from "@/lib/api/notifications";
import {
  DEFAULT_SENDS_FILTERS,
  SENDS_DAY_STEP,
  countRows,
  groupSendDays,
  hasActiveSendsFilters,
  mergeSendDays,
  navigationOrder,
  parseAutoKey,
  parseNoticeParam,
  parseNotificationTab,
  parseSendParam,
  parseSendsFilters,
  toSendsQuery,
  writeSendsFilters,
} from "./sends-view";

function manual(id: number, at: string): ManualSendRow {
  return {
    kind: "manual",
    log_id: id,
    created_at: at,
    title: `Envío ${id}`,
    body_preview: "",
    source: "admin:direct",
    dest: { kind: "user", level: "user", name: "Mateo Herrera", path: null, context: null, audience: null, club_type: null },
    sent_by: null,
    people: 1,
    read: 0,
    unread: 1,
    queued: 0,
  };
}

function auto(day: string, source: string, people: number): AutoSendRow {
  return {
    kind: "auto",
    group_key: `${day}|${source}`,
    source,
    category: "activities",
    title: source,
    sends: 1,
    people,
    read: 0,
    unread: people,
    last_at: `${day}T10:00:00Z`,
  };
}

describe("tabs and filters", () => {
  it("treats ?tab=categories as an alias of notices", () => {
    expect(parseNotificationTab("categories")).toBe("notices");
    expect(parseNotificationTab("notices")).toBe("notices");
    expect(parseNotificationTab("x")).toBe("sent");
  });

  it("defaults to manual sends of the last 30 days", () => {
    expect(parseSendsFilters({})).toEqual(DEFAULT_SENDS_FILTERS);
    expect(hasActiveSendsFilters(parseSendsFilters({}))).toBe(false);
  });

  it("reads valid values and drops the rest", () => {
    expect(parseSendsFilters({ origin: "auto", dest: "user", days: "0", q: "  hola " })).toEqual({
      origin: "auto",
      dest: "user",
      days: 0,
      q: "hola",
    });
    expect(parseSendsFilters({ origin: "nope", dest: "x", days: "15" })).toEqual(DEFAULT_SENDS_FILTERS);
  });

  it("writes only what differs from the defaults and keeps other params", () => {
    const params = writeSendsFilters(new URLSearchParams("send=4"), { ...DEFAULT_SENDS_FILTERS, days: 7, q: "sábado" });
    expect(params.get("send")).toBe("4");
    expect(params.get("days")).toBe("7");
    expect(params.get("q")).toBe("sábado");
    expect(params.has("origin")).toBe(false);
  });

  it("drops the destination filter for automatic notices and passes `before` through", () => {
    expect(toSendsQuery({ origin: "auto", dest: "user", days: 30, q: "" }, "2026-12-01")).toEqual({
      origin: "auto",
      days: 30,
      before: "2026-12-01",
      day_count: SENDS_DAY_STEP,
    });
  });
});

describe("sheet params", () => {
  it("accepts positive send ids only", () => {
    expect(parseSendParam("42")).toBe(42);
    expect(parseSendParam("0")).toBeNull();
    expect(parseSendParam("4a")).toBeNull();
  });

  it("parses auto keys with hyphens, digits, several colons and `unknown`", () => {
    expect(parseAutoKey("2026-12-14|activities:created")).toEqual({ day: "2026-12-14", source: "activities:created" });
    expect(parseAutoKey("2026-12-14|club-enrollments:reviewed")?.source).toBe("club-enrollments:reviewed");
    expect(parseAutoKey("2026-12-14|insurance:deadline_reminder:d30")?.source).toBe("insurance:deadline_reminder:d30");
    expect(parseAutoKey("2026-12-14|unknown")?.source).toBe("unknown");
    expect(parseAutoKey("2026-12-14|<script>")).toBeNull();
    expect(parseAutoKey("14-12-2026|activities:created")).toBeNull();
  });

  it("accepts category ids as notice params", () => {
    expect(parseNoticeParam("reminders")).toBe("reminders");
    expect(parseNoticeParam("../x")).toBeNull();
  });
});

describe("day groups", () => {
  const days: NotificationSendsDay[] = [
    { day: "2026-12-13", items: [manual(1, "2026-12-13T09:00:00Z")] },
    {
      day: "2026-12-14",
      items: [
        manual(2, "2026-12-14T08:00:00Z"),
        auto("2026-12-14", "activities:reminder", 10),
        manual(3, "2026-12-14T18:00:00Z"),
        auto("2026-12-14", "activities:created", 40),
      ],
    },
  ];

  it("orders days and rows newest first, automatic groups by people", () => {
    const groups = groupSendDays(days);
    expect(groups.map((g) => g.day)).toEqual(["2026-12-14", "2026-12-13"]);
    expect(groups[0]!.manual.map((r) => r.log_id)).toEqual([3, 2]);
    expect(groups[0]!.auto.map((r) => r.source)).toEqual(["activities:created", "activities:reminder"]);
    expect(countRows(groups)).toEqual({ manual: 3, auto: 2 });
  });

  it("walks manual sends and automatic groups separately in list order", () => {
    expect(navigationOrder(groupSendDays(days))).toEqual({
      manual: ["3", "2", "1"],
      auto: ["2026-12-14|activities:created", "2026-12-14|activities:reminder"],
    });
  });

  it("merges a day split across two pages", () => {
    const merged = mergeSendDays(days, [
      { day: "2026-12-13", items: [manual(9, "2026-12-13T07:00:00Z")] },
      { day: "2026-12-12", items: [manual(8, "2026-12-12T07:00:00Z")] },
    ]);
    expect(merged.map((d) => d.day)).toEqual(["2026-12-13", "2026-12-14", "2026-12-12"]);
    expect(merged[0]!.items).toHaveLength(2);
  });
});
