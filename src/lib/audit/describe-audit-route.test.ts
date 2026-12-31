import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import fr from "../../../messages/fr.json";
import ptBR from "../../../messages/pt-BR.json";
import { auditRawRoute, describeAuditRoute, genericAuditVerb, parseAuditRequest, hasAuditEntityId, shortAuditId } from "./describe-audit-route";

describe("describeAuditRoute", () => {
  it("labels a role deactivation (DELETE) as a soft delete", () => {
    expect(describeAuditRoute({ summary: "DELETE /api/v1/admin/rbac/roles/[REDACTED]" })).toEqual({
      routeKey: "roleDeactivated",
      entityKind: "role",
      softDelete: true,
    });
  });

  it("labels role creation and update", () => {
    expect(describeAuditRoute({ summary: "POST /api/v1/admin/rbac/roles" })?.routeKey).toBe("roleCreated");
    expect(
      describeAuditRoute({
        summary: "PATCH /api/v1/admin/rbac/roles/3f2a1b4c-0000-4000-8000-000000000000",
      })?.routeKey,
    ).toBe("roleUpdated");
  });

  it("tells the full replace of a role's permissions from adding some", () => {
    expect(
      describeAuditRoute({ summary: "PUT /api/v1/admin/rbac/roles/abc/permissions" })?.routeKey,
    ).toBe("rolePermissionsReplaced");
    expect(
      describeAuditRoute({ summary: "POST /api/v1/admin/rbac/roles/abc/permissions" })?.routeKey,
    ).toBe("rolePermissionsAdded");
  });

  it("keeps a plain removal of a permission from a role as a hard delete", () => {
    expect(
      describeAuditRoute({ summary: "DELETE /api/v1/admin/rbac/roles/abc/permissions/def" }),
    ).toEqual({ routeKey: "rolePermissionRemoved", entityKind: "role", softDelete: false });
  });

  it("maps the user-scoped routes to the id the backend records", () => {
    expect(
      describeAuditRoute({ summary: "POST /api/v1/admin/rbac/users/u1/roles" })?.entityKind,
    ).toBe("user");
    expect(
      describeAuditRoute({ summary: "DELETE /api/v1/admin/rbac/users/u1/roles/r1" })?.entityKind,
    ).toBe("role");
  });

  it("falls back to request_context when the summary is not a route", () => {
    expect(
      describeAuditRoute({
        summary: "Rol actualizado",
        request_context: { method: "delete", path: "/api/v1/admin/rbac/permissions/xyz" },
      })?.routeKey,
    ).toBe("permissionDeactivated");
  });

  it("returns null for unknown routes, other methods and empty input", () => {
    expect(describeAuditRoute({ summary: "POST /api/v1/clubs/1/members" })).toBeNull();
    expect(describeAuditRoute({ summary: "GET /api/v1/admin/rbac/roles" })).toBeNull();
    expect(describeAuditRoute({ summary: null })).toBeNull();
    expect(describeAuditRoute({})).toBeNull();
  });
});

describe("shortAuditId", () => {
  it("truncates long ids and leaves short ones alone", () => {
    expect(shortAuditId("3f2a1b4c-0000-4000-8000-000000000000")).toBe("3f2a1b4c…");
    expect(shortAuditId("-")).toBe("-");
  });
});

describe("describeAuditRoute - non-RBAC routes", () => {
  const cases: Array<[string, string, string, string]> = [
    ["POST /api/v1/auth/login", "sessionLogin", "session", "LOGIN"],
    ["POST /api/v1/auth/logout", "sessionLogout", "session", "LOGOUT"],
    ["PATCH /api/v1/auth/me/context", "contextChanged", "session", ""],
    ["POST /api/v1/users/me/legal-acceptance", "legalAccepted", "user", ""],
    ["PATCH /api/v1/annual-folders/templates/[REDACTED]", "folderTemplateUpdated", "folderTemplate", ""],
    ["POST /api/v1/annual-folders/templates/[REDACTED]/sections", "templateSectionAdded", "folderTemplate", ""],
    ["PATCH /api/v1/annual-folders/templates/sections/[REDACTED]", "templateSectionUpdated", "templateSection", ""],
    ["POST /api/v1/annual-folders/[REDACTED]/sections/[REDACTED]/evaluate", "folderSectionEvaluated", "folderSection", ""],
    ["POST /api/v1/annual-folders/[REDACTED]/sections/[REDACTED]/submit", "folderSectionSubmitted", "folderSection", ""],
    ["POST /api/v1/admin/achievements", "achievementCreated", "achievement", ""],
    ["PATCH /api/v1/admin/achievements/categories/4", "achievementCategoryUpdated", "achievementCategory", ""],
    ["POST /api/v1/clubs/12/finances", "financeCreated", "club", ""],
    ["DELETE /api/v1/finances/81", "financeDeleted", "finance", ""],
    ["POST /api/v1/clubs/12/activities", "activityCreated", "club", ""],
    ["PATCH /api/v1/activities/7", "activityUpdated", "activity", ""],
    ["POST /api/v1/club-sections/3/investiture-requests", "investitureRequestCreated", "clubSection", ""],
    ["POST /api/v1/investiture-requests/[REDACTED]/resolutions", "investitureRequestResolved", "investitureRequest", ""],
    ["PATCH /api/v1/users/[REDACTED]/classes/5/progress", "classProgressUpdated", "class", ""],
    ["POST /api/v1/certificate-bulk-imports/[REDACTED]/submit", "certificateBatchSubmitted", "certificateBatch", ""],
    ["POST /api/v1/admin/honor-instructor-proposals/[REDACTED]/approve", "honorProposalApproved", "honorProposal", ""],
    ["POST /api/v1/camporee-orders/[REDACTED]/approve", "camporeeOrderApproved", "camporeeOrder", ""],
    ["PUT /api/v1/camporees/9/supply-plan", "supplyPlanSaved", "camporee", ""],
    ["PUT /api/v1/union-camporees/9/supply-plan", "supplyPlanSaved", "camporee", ""],
    ["POST /api/v1/monthly-reports/[REDACTED]/submit", "monthlyReportSubmitted", "monthlyReport", ""],
  ];

  it.each(cases)("maps %s", (summary, routeKey, entityKind, action) => {
    const info = describeAuditRoute({ summary });
    expect(info?.routeKey).toBe(routeKey);
    expect(info?.entityKind).toBe(entityKind);
    expect(info?.action ?? "").toBe(action);
  });

  it("marks soft deletes only where the backend deactivates the record", () => {
    expect(describeAuditRoute({ summary: "DELETE /api/v1/admin/achievements/3" })).toMatchObject({
      routeKey: "achievementDeactivated",
      softDelete: true,
    });
    expect(describeAuditRoute({ summary: "DELETE /api/v1/activities/3" })?.softDelete).toBe(false);
    expect(
      describeAuditRoute({ summary: "DELETE /api/v1/annual-folders/templates/[REDACTED]" }),
    ).toMatchObject({ routeKey: "folderTemplateDeleted", softDelete: false });
  });

  it("does not confuse template sections with templates or folders", () => {
    expect(
      describeAuditRoute({ summary: "DELETE /api/v1/annual-folders/templates/sections/[REDACTED]" })
        ?.routeKey,
    ).toBe("templateSectionDeleted");
    expect(
      describeAuditRoute({ summary: "POST /api/v1/annual-folders/[REDACTED]/close" })?.routeKey,
    ).toBe("folderClosed");
  });

  it("keeps unknown or mismatched method rows raw", () => {
    expect(describeAuditRoute({ summary: "POST /api/v1/auth/refresh" })).toBeNull();
    expect(describeAuditRoute({ summary: "GET /api/v1/auth/login" })).toBeNull();
    expect(describeAuditRoute({ summary: "POST /api/v1/clubs/12/members" })).toBeNull();
  });
});

describe("hasAuditEntityId", () => {
  it("treats the backend placeholder and blanks as no id", () => {
    expect(hasAuditEntityId("-")).toBe(false);
    expect(hasAuditEntityId("  ")).toBe(false);
    expect(hasAuditEntityId(null)).toBe(false);
    expect(hasAuditEntityId("abc")).toBe(true);
  });
});

describe("routes without a rule and ids", () => {
  it("treats a [REDACTED] segment as an id and numbers as ids too", () => {
    expect(describeAuditRoute({ summary: "POST /api/v1/evidence-review/honor/[REDACTED]/approve" })?.routeKey).toBe("evidenceApproved");
    expect(describeAuditRoute({ summary: "POST /api/v1/evidence-review/honor/37/approve" })?.routeKey).toBe("evidenceApproved");
    expect(describeAuditRoute({ summary: "PATCH /api/v1/users/[REDACTED]" })?.routeKey).toBe("profileUpdated");
    // A redacted segment never stands for a literal word.
    expect(describeAuditRoute({ summary: "POST /api/v1/auth/[REDACTED]" })).toBeNull();
  });

  it("has own rules for the frequent routes", () => {
    expect(describeAuditRoute({ summary: "POST /api/v1/admin/users" })?.routeKey).toBe("adminUserCreated");
    expect(describeAuditRoute({ summary: "POST /api/v1/clubs/4/sections/9/roles" })?.routeKey).toBe("clubSectionRoleAssigned");
    expect(describeAuditRoute({ summary: "DELETE /api/v1/unions/3/scoring-categories/7" })?.routeKey).toBe("scoringCategoryRemoved");
    expect(describeAuditRoute({ summary: "POST /api/v1/something/new" })).toBeNull();
  });

  it("derives a generic verb and the raw route without /api/v1", () => {
    const req = (summary: string) => parseAuditRequest({ summary })!;
    expect(genericAuditVerb(req("POST /api/v1/foo/bar"))).toBe("create");
    expect(genericAuditVerb(req("POST /api/v1/foo/1/approve"))).toBe("approve");
    expect(genericAuditVerb(req("POST /api/v1/foo/1/reject"))).toBe("reject");
    expect(genericAuditVerb(req("POST /api/v1/foo/1/submit"))).toBe("action");
    expect(genericAuditVerb(req("PATCH /api/v1/foo/1"))).toBe("update");
    expect(genericAuditVerb(req("DELETE /api/v1/foo/1"))).toBe("delete");
    expect(auditRawRoute(req("POST /api/v1/evidence-review/honor/37/approve"))).toBe("POST /evidence-review/honor/37/approve");
  });
});

describe("write routes of the backend have a label", () => {
  const cases: Array<[string, string]> = [
    ["POST /api/v1/clubs/13/units", "unitCreated"],
    ["PUT /api/v1/camporee-events/33/rubrics", "camporeeRubricsSaved"],
    ["DELETE /api/v1/users/[REDACTED]/honors/685", "userHonorAbandoned"],
    ["PATCH /api/v1/admin/allergies/3", "allergyUpdated"],
    ["DELETE /api/v1/admin/churches/3", "churchDeactivated"],
    ["POST /api/v1/admin/notifications/sends/all", "notificationSentToAll"],
    ["POST /api/v1/camporees/union", "camporeeUnionCreated"],
    ["DELETE /api/v1/camporees/union/4", "camporeeDeactivated"],
    ["PATCH /api/v1/camporees/union/4/members/9/approve", "camporeeMemberApproved"],
    ["PATCH /api/v1/camporees/payments/8/approve", "camporeePaymentApproved"],
    ["PATCH /api/v1/notifications/read-all", "notificationsAllRead"],
    ["POST /api/v1/materials/orders/MAT-12/approve", "materialOrderApproved"],
    ["POST /api/v1/club-sections/3/membership-requests/9/verify-consent", "consentVerified"],
    ["POST /api/v1/annual-folders/rankings/recalculate", "annualProgressRecalculated"],
    ["POST /api/v1/auth/oauth/google/token", "socialSignIn"],
    ["POST /api/v1/investiture/enrollments/bulk-approve", "legacyInvestitureAttempted"],
  ];

  it.each(cases)("maps %s", (summary, routeKey) => {
    expect(describeAuditRoute({ summary })?.routeKey).toBe(routeKey);
  });

  it("has a label in the 4 languages for every key used by a rule", () => {
    const source = readFileSync(resolve(__dirname, "describe-audit-route.ts"), "utf8");
    const union = source.split("export type AuditRouteKey")[1]!.split(";")[0]!;
    const keys = [...union.matchAll(/"(\w+)"/g)].map((match) => match[1]!);
    expect(keys.length).toBeGreaterThan(400);
    for (const messages of [es, en, fr, ptBR]) {
      const labels = findRoutes(messages)!;
      expect(keys.filter((key) => !labels[key])).toEqual([]);
    }
  });
});

/** The message block that holds the route labels. */
function findRoutes(node: unknown): Record<string, string> | null {
  if (!node || typeof node !== "object") return null;
  if ("userHonorStarted" in node) return node as Record<string, string>;
  for (const child of Object.values(node)) {
    const found = findRoutes(child);
    if (found) return found;
  }
  return null;
}
