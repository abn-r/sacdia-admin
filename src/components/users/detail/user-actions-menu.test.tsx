import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/components/users/detail/test-utils";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/api/client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api/client")>("@/lib/api/client");
  return { ...actual, apiRequestFromClient: vi.fn() };
});

import { UserActionsMenu } from "@/components/users/detail/user-actions-menu";

function renderMenu(props: Partial<React.ComponentProps<typeof UserActionsMenu>> = {}) {
  return renderWithIntl(
    <UserActionsMenu
      userId="u-1"
      fullName="Mateo Herrera"
      active
      canChangeActive
      canResendInvitation={false}
      {...props}
    />,
  );
}

describe("UserActionsMenu", () => {
  afterEach(cleanup);

  it("renders nothing when the viewer can do nothing (territory roles, own account)", () => {
    renderMenu({ canChangeActive: false, canResendInvitation: false });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("offers only deactivation to an admin on an active account", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    expect(await screen.findByRole("menuitem", { name: "Desactivar cuenta…" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Reenviar invitación" })).not.toBeInTheDocument();
  });

  it("offers reactivation on a deactivated account and the invitation only when pending", async () => {
    const user = userEvent.setup();
    renderMenu({ active: false, canResendInvitation: true });
    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    expect(await screen.findByRole("menuitem", { name: "Reactivar cuenta…" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Reenviar invitación" })).toBeInTheDocument();
  });

  it("a territory viewer with a pending invitation sees only the resend", async () => {
    const user = userEvent.setup();
    renderMenu({ canChangeActive: false, canResendInvitation: true });
    await user.click(screen.getByRole("button", { name: "Más acciones" }));
    expect(await screen.findByRole("menuitem", { name: "Reenviar invitación" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /cuenta…/ })).not.toBeInTheDocument();
  });
});
