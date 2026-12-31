import { describe, expect, it, vi } from "vitest";

const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
vi.mock("next/navigation", () => ({ redirect }));

import ResourceCategoriesRedirect from "./page";

describe("/resources/categories", () => {
  it("opens the categories sheet over the library", () => {
    expect(() => ResourceCategoriesRedirect()).toThrow("NEXT_REDIRECT:/dashboard/resources?sheet=categories");
  });
});
