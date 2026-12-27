import { describe, expect, it, vi } from "vitest";

import messages from "../../../../messages/es.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) => (key: string) => {
    const path = `${namespace}.${key}`.split(".");
    let node: unknown = messages;
    for (const part of path) node = (node as Record<string, unknown>)?.[part];
    return typeof node === "string" ? node : path.join(".");
  },
  getLocale: async () => "es",
}));

vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn() }));

const getAdminUserDetailMock = vi.fn();
vi.mock("@/lib/api/admin-users", async (orig) => ({
  ...(await orig<typeof import("@/lib/api/admin-users")>()),
  getAdminUserDetail: (...args: unknown[]) => getAdminUserDetailMock(...args),
}));

import { generateMetadata as rolesMetadata } from "./configuration/roles/page";
import { generateMetadata as auditMetadata } from "./configuration/audit/page";
import { generateMetadata as investitureSettingsMetadata } from "./configuration/investiture/page";
import { generateMetadata as activityDetailMetadata } from "./clubs/activities/[id]/page";
import { generateMetadata as transactionNewMetadata } from "./finances/new/page";
import { generateMetadata as productEditMetadata } from "./materials/catalog/[id]/edit/page";
import { generateMetadata as clubImportMetadata } from "./clubs/import/page";
import { generateMetadata as usersMetadata } from "./users/page";
import { generateMetadata as userDetailMetadata } from "./users/[userId]/page";
import { generateMetadata as financesMetadata } from "./finances/page";
import { generateMetadata as allergiesMetadata } from "./catalogs/allergies/page";
import { generateMetadata as jobsMetadata } from "./system/jobs/page";
import { generateMetadata as yearEndMetadata } from "./year-end/page";

const getActivityMock = vi.fn();
vi.mock("@/lib/api/activities", async (orig) => ({
  ...(await orig<typeof import("@/lib/api/activities")>()),
  getActivity: (...args: unknown[]) => getActivityMock(...args),
}));

describe("dashboard page titles", () => {
  it.each([
    // Needs the admin.roles fragment merged into messages/es.json.
    ["roles", rolesMetadata, "Roles y permisos"],
    ["audit", auditMetadata, "Auditoría"],
    ["investiture settings", investitureSettingsMetadata, "Ventana y pastores"],
    ["users list", usersMetadata, "Usuarios"],
    ["finances", financesMetadata, messages.finances.page.title],
    ["catalog allergies", allergiesMetadata, messages.catalogs.pages.allergies.title],
    ["system jobs", jobsMetadata, "Sistema"],
    ["year end", yearEndMetadata, messages.year_end.page.title],
    ["new transaction", transactionNewMetadata, messages.finances.form.titleNew],
    ["edit product", productEditMetadata, messages.ops.materials.form.product.editTitle],
    ["club import", clubImportMetadata, messages.people.clubs.import.heading],
  ])("%s has a localized tab title", async (_name, generate, expected) => {
    const metadata = await (generate as () => Promise<{ title: string }>)();
    expect(metadata.title).toBe(expected);
  });

  it("user detail falls back to the localized title when the user cannot be loaded", async () => {
    getAdminUserDetailMock.mockRejectedValueOnce(new Error("boom"));
    const metadata = await userDetailMetadata({ params: Promise.resolve({ userId: "u1" }) });
    expect(metadata.title).toBe("Detalle de usuario");
  });

  it("user detail uses the user's display name", async () => {
    getAdminUserDetailMock.mockResolvedValueOnce({
      user_id: "u1",
      name: "Ana",
      paternal_last_name: "Pérez",
      maternal_last_name: "Gómez",
    });
    const metadata = await userDetailMetadata({ params: Promise.resolve({ userId: "u1" }) });
    expect(String(metadata.title)).toContain("Ana");
  });

  it("activity detail uses the activity name", async () => {
    getActivityMock.mockResolvedValueOnce({ activity_id: 7, name: "Caminata" });
    const metadata = await activityDetailMetadata({ params: Promise.resolve({ id: "7" }) });
    expect(metadata.title).toBe("Caminata");
  });

  it("activity detail falls back to the section title when the activity cannot be loaded", async () => {
    getActivityMock.mockRejectedValueOnce(new Error("boom"));
    const metadata = await activityDetailMetadata({ params: Promise.resolve({ id: "7" }) });
    expect(metadata.title).toBe(messages.people.activities.screen.activities);
  });
});
