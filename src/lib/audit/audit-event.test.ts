import { describe, expect, it } from "vitest";
import type { AdminAuditLogItem } from "@/lib/api/audit-logs";
import {
  auditActorDisplay,
  auditActorSubline,
  auditClientLabel,
  auditCodeWordKey,
  auditGenericRawRoute,
  auditInitials,
  auditIsReactivable,
  auditPersonName,
  auditRecordLabel,
  auditRequestFacts,
  auditSentence,
  groupAuditByDay,
  isAuditDenied,
  maskAuditIdentifier,
  summarizeAuditUserAgent,
} from "./audit-event";

function row(overrides: Partial<AdminAuditLogItem> = {}): AdminAuditLogItem {
  return {
    audit_log_id: "1",
    entity_type: "clubs",
    entity_id: "12",
    action: "UPDATED",
    result: "succeeded",
    summary: null,
    actor: null,
    created_at: "2026-12-17T22:32:08.000Z",
    ...overrides,
  };
}

describe("names", () => {
  it("joins name and paternal last name", () => {
    expect(auditPersonName({ user_id: "u", name: "Daniela", paternal_last_name: "Ortega" })).toBe("Daniela Ortega");
    expect(auditPersonName({ user_id: "u", name: "Daniela", paternal_last_name: null })).toBe("Daniela");
    expect(auditPersonName({ user_id: "u", name: null, paternal_last_name: null })).toBeNull();
    expect(auditPersonName(null)).toBeNull();
  });

  it("takes two initials", () => {
    expect(auditInitials("Daniela Ortega")).toBe("DO");
    expect(auditInitials("mateo")).toBe("M");
    expect(auditInitials("Ana María de la Cruz")).toBe("AM");
    expect(auditInitials(null)).toBe("");
  });
});

describe("auditSentence", () => {
  it("reads login, failed login and logout from the action", () => {
    expect(auditSentence(row({ action: "LOGIN" }))).toEqual({ kind: "login" });
    expect(auditSentence(row({ action: "LOGOUT" }))).toEqual({ kind: "logout" });
    expect(auditSentence(row({ action: "LOGIN_FAILED", login_identifier: "toma•••@correo.org" }))).toEqual({
      kind: "loginFailed",
      identifier: "toma•••@correo.org",
    });
  });

  it("still understands session rows stored as CREATED with the route in the summary", () => {
    expect(auditSentence(row({ action: "CREATED", summary: "POST /api/v1/auth/login" }))).toEqual({ kind: "login" });
    expect(auditSentence(row({ action: "CREATED", summary: "POST /api/v1/auth/logout" }))).toEqual({ kind: "logout" });
  });

  it("describes a known route, keeps a free summary, and falls back to the action", () => {
    expect(auditSentence(row({ summary: "DELETE /api/v1/admin/rbac/roles/[REDACTED]" }))).toEqual({
      kind: "route",
      routeKey: "roleDeactivated",
    });
    expect(auditSentence(row({ summary: "Aprobó la inscripción" }))).toEqual({ kind: "text", text: "Aprobó la inscripción" });
    expect(auditSentence(row({ summary: "POST /api/v1/clubs/12/members" }))).toEqual({
      kind: "generic",
      verb: "create",
      topic: null,
    });
    expect(auditSentence(row({ action: "CREATED" }))).toEqual({ kind: "action", action: "CREATED" });
  });
});

describe("maskAuditIdentifier", () => {
  it("keeps the first 4 letters of a long local part", () => {
    expect(maskAuditIdentifier("tomas.aguilar@correo.org")).toBe("toma•••@correo.org");
  });

  it("keeps one letter when the local part has 4 or fewer", () => {
    expect(maskAuditIdentifier("tom@correo.org")).toBe("t•••@correo.org");
    expect(maskAuditIdentifier("tomy@correo.org")).toBe("t•••@correo.org");
  });

  it("never touches an already masked value, and leaves non-emails alone", () => {
    expect(maskAuditIdentifier("toma•••@correo.org")).toBe("toma•••@correo.org");
    expect(maskAuditIdentifier("abc")).toBe("abc");
    expect(maskAuditIdentifier(null)).toBeNull();
  });
});

describe("auditActorSubline", () => {
  const person = { user_id: "u", name: "Sofía", paternal_last_name: "Herrera" };
  const base = { actor: person, actor_kind: "user", actor_role_name: null, on_behalf_of: null, action: "UPDATED", login_identifier: null };

  it("a guardian acting says on whose behalf", () => {
    expect(
      auditActorSubline({
        ...base,
        actor_kind: "guardian_acting",
        on_behalf_of: { user_id: "e", name: "Emma", paternal_last_name: "Herrera" },
      }),
    ).toEqual({ kind: "guardianActing", onBehalfOf: "Emma Herrera" });
  });

  it("supervised, system and linked-device accounts have their own line", () => {
    expect(auditActorSubline({ ...base, actor_kind: "supervised_user" })).toEqual({ kind: "supervised" });
    expect(auditActorSubline({ ...base, actor: null, actor_kind: "system" })).toEqual({ kind: "system" });
    expect(auditActorSubline({ ...base, actor_kind: "linked_device" })).toEqual({ kind: "linkedDevice" });
  });

  it("nobody signed in: an attempt on an account, or no session", () => {
    expect(
      auditActorSubline({ ...base, actor: null, actor_kind: "anonymous", action: "LOGIN_FAILED", login_identifier: "a•••@b.c" }),
    ).toEqual({ kind: "attempt" });
    expect(auditActorSubline({ ...base, actor: null, actor_kind: "anonymous" })).toEqual({ kind: "nobody" });
  });

  it("a person shows the role they had when acting", () => {
    expect(auditActorSubline({ ...base, actor_role_name: "Director de club" })).toEqual({ kind: "role", role: "Director de club" });
    expect(auditActorSubline(base)).toEqual({ kind: "none" });
  });

  it("tells a person from the system and from nobody", () => {
    expect(auditActorDisplay({ actor: person, actor_kind: "user" })).toEqual({ kind: "person", name: "Sofía Herrera" });
    expect(auditActorDisplay({ actor: null, actor_kind: "system" })).toEqual({ kind: "system" });
    expect(auditActorDisplay({ actor: null, actor_kind: "anonymous" })).toEqual({ kind: "nobody" });
  });
});

describe("client and user agent", () => {
  it("reads browser and system of the panel", () => {
    expect(
      summarizeAuditUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"),
    ).toEqual({ browser: "Chrome", os: "macOS", device: null });
    expect(summarizeAuditUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Edg/131.0")).toMatchObject({
      browser: "Edge",
      os: "Windows",
    });
  });

  it("reads the device of the app", () => {
    expect(summarizeAuditUserAgent("SACDIA/3.4.0 (iPhone; iOS 18.1) Dart/3.6").device).toBe("iPhone (iOS 18.1)");
    expect(summarizeAuditUserAgent("SACDIA/3.4.0 (Android 15; Pixel 8) Dart/3.6").device).toBe("Android 15");
  });

  it("has nothing to say without a user agent", () => {
    expect(summarizeAuditUserAgent(null)).toEqual({ browser: null, os: null, device: null });
  });

  it("composes the label by client", () => {
    const chrome = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) Chrome/131.0 Safari/537.36";
    expect(auditClientLabel("panel", chrome)).toEqual({ kind: "panelFull", browser: "Chrome", os: "macOS" });
    expect(auditClientLabel("panel", "node")).toEqual({ kind: "panel" });
    expect(auditClientLabel("app", "SACDIA/3.4.0 (iPhone; iOS 18.1) Dart/3.6")).toEqual({ kind: "appDevice", device: "iPhone (iOS 18.1)" });
    expect(auditClientLabel("app", null)).toEqual({ kind: "app" });
    expect(auditClientLabel("system", null)).toEqual({ kind: "system" });
    expect(auditClientLabel(undefined, chrome)).toEqual({ kind: "other" });
  });
});

describe("request facts", () => {
  it("reads the request context of the detail", () => {
    expect(
      auditRequestFacts({
        status_code: null,
        request_context: {
          ip: "203.0.113.14",
          user_agent: "node",
          method: "post",
          path: "/api/v1/x",
          status_code: 201,
          duration_ms: 184,
        },
      }),
    ).toEqual({ ip: "203.0.113.14", userAgent: "node", method: "POST", path: "/api/v1/x", statusCode: 201, durationMs: 184 });
  });

  it("falls back to the row status code and empty values", () => {
    expect(auditRequestFacts({ status_code: 403, request_context: null })).toEqual({
      ip: null,
      userAgent: null,
      method: null,
      path: null,
      statusCode: 403,
      durationMs: null,
    });
    expect(auditRequestFacts(null).statusCode).toBeNull();
  });

  it("names the record and leaves the id out when there is none", () => {
    expect(auditRecordLabel({ entity_type: "clubs", entity_id: "31" })).toBe("clubs · 31");
    expect(auditRecordLabel({ entity_type: "auth", entity_id: "-" })).toBe("auth");
  });
});

describe("small readings", () => {
  it("knows which status codes have a word", () => {
    expect(auditCodeWordKey(400)).toBe("400");
    expect(auditCodeWordKey(418)).toBeNull();
    expect(auditCodeWordKey(null)).toBeNull();
  });

  it("flags a soft deactivation as reactivable", () => {
    expect(auditIsReactivable(row({ action: "DELETED", summary: "DELETE /api/v1/admin/rbac/roles/[REDACTED]" }))).toBe(true);
    expect(auditIsReactivable(row({ action: "DELETED", summary: "DELETE /api/v1/finances/3" }))).toBe(false);
    expect(auditIsReactivable(row({ action: "UPDATED", summary: "DELETE /api/v1/admin/rbac/roles/1" }))).toBe(false);
  });

  it("flags a denied access by action or by 403", () => {
    expect(isAuditDenied({ action: "AUTHORIZATION_DENIED", status_code: null })).toBe(true);
    expect(isAuditDenied({ action: "UPDATED", status_code: 403 })).toBe(true);
    expect(isAuditDenied({ action: "UPDATED", status_code: 400 })).toBe(false);
  });
});

describe("groupAuditByDay", () => {
  it("groups newest-first rows by calendar day in the display zone and counts failures", () => {
    const rows = [
      row({ audit_log_id: "4", created_at: "2026-12-18T01:00:00.000Z" }), // 17 dic, 19:00 in Mexico City
      row({ audit_log_id: "3", created_at: "2026-12-17T20:00:00.000Z", result: "failed" }),
      row({ audit_log_id: "2", created_at: "2026-12-17T10:00:00.000Z" }),
      row({ audit_log_id: "1", created_at: "2026-12-16T20:00:00.000Z", result: "failed" }),
    ];
    const groups = groupAuditByDay(rows, "America/Mexico_City");
    expect(groups.map((g) => [g.day, g.items.map((i) => i.audit_log_id), g.failed])).toEqual([
      ["2026-12-17", ["4", "3", "2"], 1],
      ["2026-12-16", ["1"], 1],
    ]);
  });

  it("returns nothing for no rows", () => {
    expect(groupAuditByDay([], "UTC")).toEqual([]);
  });
});

describe("R2: generic sentence and unknown client", () => {
  it("gives a generic sentence with the category for a route with no rule", () => {
    const item = row({ summary: "POST /api/v1/certification-things/9/approve", category: "certificates" });
    expect(auditSentence(item)).toEqual({ kind: "generic", verb: "approve", topic: "certificates" });
    expect(auditGenericRawRoute(item)).toBe("POST /certification-things/9/approve");
  });

  it("leaves the topic out for «other» and keeps rows with a rule or free text as they were", () => {
    expect(auditSentence(row({ summary: "DELETE /api/v1/nothing/1", category: "other" }))).toEqual({
      kind: "generic",
      verb: "delete",
      topic: null,
    });
    expect(auditSentence(row({ summary: "POST /api/v1/admin/users" }))).toEqual({ kind: "route", routeKey: "adminUserCreated" });
    expect(auditSentence(row({ summary: "Se aprobó el lote" }))).toEqual({ kind: "text", text: "Se aprobó el lote" });
    expect(auditGenericRawRoute(row({ summary: "POST /api/v1/admin/users" }))).toBeNull();
  });

  it("reads client null as unknown, never as the server", () => {
    expect(auditClientLabel(null, null)).toEqual({ kind: "unknown" });
    expect(auditClientLabel("system", null)).toEqual({ kind: "system" });
  });
});

describe("auditSentence with old English summaries", () => {
  const base = { action: "UPDATED", entity_type: "roles", login_identifier: null };

  it("translates them and never shows the permission id", () => {
    expect(auditSentence({ ...base, summary: "Synced permissions for role director" })).toEqual({
      kind: "legacy",
      key: "rolePermissionsUpdated",
      values: { name: "director" },
    });
    expect(
      auditSentence({ ...base, summary: "Removed direct permission 7b0f3c1e-0000-4000-8000-000000000001" }),
    ).toEqual({ kind: "legacy", key: "directPermissionRemoved", values: {} });
  });

  it("splits a club position so its role can be translated", () => {
    expect(auditSentence({ ...base, summary: "Asignado deputy-director: Ana Ruiz" })).toEqual({
      kind: "position",
      change: "assigned",
      role: "deputy-director",
      person: "Ana Ruiz",
    });
  });

  it("never shows the ids of a director change", () => {
    expect(auditSentence({ ...base, summary: "Sucesión de director en la sección 167: 7b0f -> 9c1e" })).toEqual({
      kind: "legacy",
      key: "directorChanged",
      values: {},
    });
  });

  it("names the activity attendance route", () => {
    expect(auditSentence({ ...base, summary: "PUT /api/v1/activities/34/rsvp" })).toEqual({
      kind: "route",
      routeKey: "activityRsvp",
    });
  });
});
