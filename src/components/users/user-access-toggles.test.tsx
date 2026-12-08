import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl, ud } from "@/components/users/detail/test-utils";
import { ApiError } from "@/lib/api/client";

const { mockApiRequest, mockRefresh } = vi.hoisted(() => ({
  mockApiRequest: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock("@/lib/api/client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api/client")>("@/lib/api/client");
  return { ...actual, apiRequestFromClient: mockApiRequest };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh, push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { UserAccessToggles } from "@/components/users/user-access-toggles";

function renderToggles(canManage: boolean, active = true) {
  return renderWithIntl(
    <UserAccessToggles
      userId="user-1"
      fullName="Mateo Herrera"
      active={active}
      canManage={canManage}
    />,
  );
}

describe("UserAccessToggles", () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
    mockApiRequest.mockResolvedValue(undefined);
    mockRefresh.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("hides the Accesos section when the actor cannot manage access flags", () => {
    renderToggles(false);

    expect(screen.queryByText(ud("access.sectionTitle"))).not.toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("shows only the account switch for admin actors", () => {
    renderToggles(true);

    expect(screen.getByText(ud("access.sectionTitle"))).toBeInTheDocument();
    expect(screen.getAllByRole("switch")).toHaveLength(1);
    // The app and panel switches are gone: neither flag gates anything (R5-05).
    expect(screen.queryByRole("switch", { name: "App móvil" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("switch", { name: "Panel administrativo" }),
    ).not.toBeInTheDocument();
  });

  it("does not PATCH until the change is confirmed", async () => {
    const user = userEvent.setup();
    renderToggles(true);

    await user.click(screen.getByRole("switch", { name: ud("access.activeLabel") }));

    expect(await screen.findByRole("alertdialog")).toBeInTheDocument();
    expect(mockApiRequest).not.toHaveBeenCalled();
  });

  it("PATCHes active after confirming and refreshes the page", async () => {
    const user = userEvent.setup();
    renderToggles(true, false);

    await user.click(screen.getByRole("switch", { name: ud("access.activeLabel") }));
    await user.click(
      await screen.findByRole("button", { name: ud("reactivate.confirm") }),
    );

    await waitFor(() =>
      expect(mockApiRequest).toHaveBeenCalledWith(
        "/admin/users/user-1",
        expect.objectContaining({ method: "PATCH", body: { active: true } }),
      ),
    );
    await waitFor(() => expect(mockRefresh).toHaveBeenCalled());
  });

  it("cancelling leaves the switch and the server untouched", async () => {
    const user = userEvent.setup();
    renderToggles(true);

    const active = screen.getByRole("switch", { name: ud("access.activeLabel") });
    await user.click(active);
    await user.click(await screen.findByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(active).toHaveAttribute("aria-checked", "true");
    expect(mockApiRequest).not.toHaveBeenCalled();
  });

  it("turning the account off asks with the deactivation copy", async () => {
    const user = userEvent.setup();
    renderToggles(true, true);

    await user.click(screen.getByRole("switch", { name: ud("access.activeLabel") }));

    expect(await screen.findByText(ud("deactivate.title").replace("{name}", "Mateo Herrera"))).toBeInTheDocument();
  });

  it("says the target outranks the viewer on 403 GUARD_PERMISSION_DENIED", async () => {
    mockApiRequest.mockRejectedValueOnce(
      new ApiError("denied", 403, { code: "GUARD_PERMISSION_DENIED" }),
    );
    const user = userEvent.setup();
    renderToggles(true, true);

    await user.click(screen.getByRole("switch", { name: ud("access.activeLabel") }));
    await user.click(await screen.findByRole("button", { name: ud("deactivate.confirm") }));

    expect(await screen.findByRole("alert")).toHaveTextContent(ud("actionErrors.outranked"));
  });

  it("says why on 403 ADMIN_USER_CANNOT_DEACTIVATE_SELF", async () => {
    mockApiRequest.mockRejectedValueOnce(
      new ApiError("self", 403, { code: "ADMIN_USER_CANNOT_DEACTIVATE_SELF" }),
    );
    const user = userEvent.setup();
    renderToggles(true, true);

    await user.click(screen.getByRole("switch", { name: ud("access.activeLabel") }));
    await user.click(await screen.findByRole("button", { name: ud("deactivate.confirm") }));

    expect(await screen.findByRole("alert")).toHaveTextContent(ud("actionErrors.selfDeactivate"));
  });

  it("keeps the dialog open with an inline error when the PATCH fails", async () => {
    mockApiRequest.mockRejectedValueOnce(new Error("boom"));
    const user = userEvent.setup();
    renderToggles(true, false);

    await user.click(screen.getByRole("switch", { name: ud("access.activeLabel") }));
    await user.click(
      await screen.findByRole("button", { name: ud("reactivate.confirm") }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo actualizar el acceso. Intenta de nuevo.",
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
