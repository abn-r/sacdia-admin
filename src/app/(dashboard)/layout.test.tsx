import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import messages from "../../../messages/es.json";

const { refresh, requireAdminUser } = vi.hoisted(() => ({
  refresh: vi.fn(),
  requireAdminUser: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "es",
  getMessages: async () => messages,
  getTranslations: async () => (key: string) => key,
}));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser }));
vi.mock("@/server/server-actions", () => ({ getPreference: vi.fn() }));
vi.mock("@/lib/dashboard/sidebar-insights", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/dashboard/sidebar-insights")>()),
  loadSidebarInsights: vi.fn(),
}));
vi.mock("@/app/(dashboard)/dashboard/_components/sidebar/app-sidebar", () => ({
  AppSidebar: () => null,
}));
vi.mock("@/app/(dashboard)/dashboard/_components/sidebar/header-user-menu", () => ({
  HeaderUserMenu: () => null,
}));
vi.mock("@/app/(dashboard)/dashboard/_components/sidebar/search-dialog", () => ({
  SearchDialog: () => null,
}));

import { ApiError } from "@/lib/api/client";
import DashboardLayout from "./layout";

afterEach(cleanup);

/** Renders the async server component that the layout returns on a failure. */
async function renderLayout() {
  const element = (await DashboardLayout({
    children: <p>página</p>,
    modal: null,
  })) as unknown as { type: (props: object) => Promise<React.ReactElement>; props: object };
  render(await element.type(element.props));
}

describe("DashboardLayout without an answer from the API", () => {
  it.each([
    [429, messages.shared.kit.errorState.rateLimitedTitle],
    [503, messages.shared.kit.errorState.title],
  ])("shows a retry instead of closing the session on %i", async (status, title) => {
    requireAdminUser.mockRejectedValueOnce(new ApiError("x", status, null));
    await renderLayout();
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.queryByText("página")).not.toBeInTheDocument();
    screen.getByRole("button", { name: /Reintentar/ }).click();
    expect(refresh).toHaveBeenCalled();
  });

  it("lets the redirects through", async () => {
    requireAdminUser.mockRejectedValueOnce(new Error("NEXT_REDIRECT"));
    await expect(DashboardLayout({ children: null, modal: null })).rejects.toThrow("NEXT_REDIRECT");
  });
});
