import { describe, expect, it, vi } from "vitest";

import { PageAccessForbidden } from "@/components/shared/page-access-forbidden";
import { CamporeeFormView } from "./camporee-form-view";

const user = {
  authorization: {
    territory: { level: "division", division_id: 1, union_id: null, local_field_id: null },
  },
};

vi.mock("next/navigation", () => ({ notFound: vi.fn() }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: async () => user }));
// The role holds the permission; only the territory rule denies it.
vi.mock("@/lib/auth/screen-catalog", () => ({
  camporeeScreenId: () => "campamentos-list-local",
  canCapability: () => true,
}));
vi.mock("@/lib/api/camporees", () => ({}));
vi.mock("./camporee-form-page", () => ({ CamporeeFormPage: () => null }));

describe("CamporeeFormView", () => {
  it.each(["local", "union"] as const)("denies a division creating a %s camporee by URL", async (kind) => {
    const view = await CamporeeFormView({ kind });

    expect(view.type).toBe(PageAccessForbidden);
  });
});
