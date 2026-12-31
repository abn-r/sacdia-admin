import { describe, expect, it } from "vitest";
import type { NotificationSendDetail } from "@/lib/api/notifications";
import {
  TITLE_MAX,
  allowedComposeKinds,
  emptyDraft,
  parseDestPath,
  pickAudience,
  prefillFromSend,
  reachOf,
  territoryTarget,
  validateDraft,
} from "./compose";

describe("destinations by capability", () => {
  it("lists only the allowed kinds and prefers territory", () => {
    expect(allowedComposeKinds({ user: true, territory_role: false, all: true })).toEqual(["user", "all"]);
    expect(emptyDraft(["user", "territory_role"]).kind).toBe("territory_role");
    expect(emptyDraft(["all"]).kind).toBe("all");
  });
});

describe("territory target", () => {
  it("targets the deepest sendable step", () => {
    expect(
      territoryTarget([
        { level: "system", id: null, name: "Sistema" },
        { level: "division", id: 1, name: "DIA" },
        { level: "union", id: 4, name: "Unión" },
      ]),
    ).toEqual({ level: "union", id: 4 });
  });

  it("does not send to the system node (that is «Todos»)", () => {
    expect(territoryTarget([{ level: "system", id: null, name: "Sistema" }])).toBeNull();
    expect(territoryTarget([])).toBeNull();
  });
});

describe("audience counts", () => {
  it("keeps the chosen audience while it reaches someone", () => {
    expect(pickAudience("board", { membership: 10, board: 2, counselors: 0, parents: 0 })).toBe("board");
  });

  it("moves to the first audience with people", () => {
    expect(pickAudience("counselors", { membership: 0, board: 3, counselors: 0, parents: 1 })).toBe("board");
  });
});

describe("validation", () => {
  it("asks for the destination, title and message", () => {
    expect(validateDraft({ ...emptyDraft(["user"]), kind: "user" })).toEqual({ person: true, title: true, body: true });
    expect(validateDraft({ ...emptyDraft(["territory_role"]), title: "Hola", body: "Mensaje" })).toEqual({ territory: true });
    expect(validateDraft({ ...emptyDraft(["all"]), title: "Hola", body: "Mensaje" })).toEqual({});
  });
});

describe("duplicate as new", () => {
  it("parses destination paths", () => {
    expect(parseDestPath("/d:1/u:3/lf:7/c:12/s:30")).toEqual([
      { level: "division", id: 1 },
      { level: "union", id: 3 },
      { level: "local_field", id: 7 },
      { level: "club", id: 12 },
      { level: "club_section", id: 30 },
    ]);
    expect(parseDestPath(null)).toEqual([]);
  });

  it("prefills a territory send without the section level", () => {
    const detail = {
      log_id: 9,
      created_at: "2026-12-14T10:00:00Z",
      title: "x".repeat(TITLE_MAX + 10),
      body: "Mensaje",
      source: "admin:territory",
      dest: {
        kind: "territory_role",
        level: "club_section",
        path: "/d:1/u:3/c:12/s:30",
        name: "Orión",
        context: null,
        audience: "counselors",
        club_type: { id: 2, name: "Conquistadores" },
      },
      sent_by: null,
      facts: { people: 1, read: 0, unread: 1, queued: 0, with_app: 1, inbox_only: 0 },
      reads_by_territory: [],
      can_duplicate: true,
    } satisfies NotificationSendDetail;
    const prefill = prefillFromSend(detail);
    expect(prefill.kind).toBe("territory_role");
    expect(prefill.title).toHaveLength(TITLE_MAX);
    expect(prefill.audience).toBe("counselors");
    expect(prefill.clubTypeId).toBe(2);
    expect(prefill.path.map((step) => step.level)).toEqual(["division", "union", "club"]);
  });
});

describe("reach line", () => {
  it("counts one person for a direct send", () => {
    const person = { user_id: "u", name: "Mateo", email: "m@x", club_name: null, section_name: null, has_app: false };
    expect(reachOf({ kind: "user", person }, null)).toEqual({ people: 1, withApp: 0, inboxOnly: 1 });
  });

  it("uses the audience preview otherwise", () => {
    expect(reachOf({ kind: "all", person: null }, { people: 5, with_app: 3, inbox_only: 2, by_audience: null })).toEqual({
      people: 5,
      withApp: 3,
      inboxOnly: 2,
    });
    expect(reachOf({ kind: "all", person: null }, null)).toBeNull();
  });
});
