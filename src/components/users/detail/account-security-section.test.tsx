import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderWithIntl, ud } from "./test-utils";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  sessions: vi.fn(),
  mfaStatus: vi.fn(),
  mfaReset: vi.fn(),
  revokeAll: vi.fn(),
  setPassword: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/api/admin-users", () => ({
  listAdminUserSessionsFromClient: mocks.sessions,
  getAdminUserMfaStatusFromClient: mocks.mfaStatus,
  resetAdminUserMfaFromClient: mocks.mfaReset,
  revokeAllAdminUserSessionsFromClient: mocks.revokeAll,
  setAdminUserPasswordFromClient: mocks.setPassword,
}));

import { ApiError } from "@/lib/api/client";
import { UserSecuritySection } from "./account-security-section";

const props = { userId: "u1", fullName: "Mateo Herrera", hasPanelAccess: true };

afterEach(cleanup);

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset());
  mocks.sessions.mockResolvedValue([{ sessionId: "s1" }, { sessionId: "s2" }]);
  mocks.mfaStatus.mockResolvedValue(true);
});

describe("UserSecuritySection", () => {
  it("renders nothing for a family profile", () => {
    const { container } = renderWithIntl(
      <UserSecuritySection {...props} access={{ kind: "none" }} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it.each(["self", "outranked", "territory"] as const)(
    "shows one explanatory row and no controls when blocked (%s)",
    (reason) => {
      renderWithIntl(<UserSecuritySection {...props} access={{ kind: "blocked", reason }} />);
      expect(screen.getByText(ud("security.blockedLabel"))).toBeInTheDocument();
      expect(screen.getByText(ud(`security.blocked.${reason}`))).toBeInTheDocument();
      expect(screen.queryByRole("button")).toBeNull();
      expect(mocks.sessions).not.toHaveBeenCalled();
    },
  );

  it("shows password, two-step and sessions rows with their state", async () => {
    renderWithIntl(<UserSecuritySection {...props} access={{ kind: "manage" }} />);
    expect(screen.getByText(ud("security.password.description"))).toBeInTheDocument();
    expect(await screen.findByText("Activa")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: ud("security.mfa.action") })).toBeInTheDocument();
    expect(await screen.findByText("2 dispositivos con sesión iniciada.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: ud("security.sessions.action") })).toBeInTheDocument();
  });

  it("hides the two-step row without panel access, and says Ninguna with no sessions", async () => {
    mocks.sessions.mockResolvedValue([]);
    renderWithIntl(
      <UserSecuritySection {...props} hasPanelAccess={false} access={{ kind: "manage" }} />,
    );
    expect(await screen.findByText("Ninguna.")).toBeInTheDocument();
    expect(screen.queryByText(ud("security.mfa.label"))).toBeNull();
    expect(mocks.mfaStatus).not.toHaveBeenCalled();
  });

  it("offers no reset button when two-step is inactive", async () => {
    mocks.mfaStatus.mockResolvedValue(false);
    renderWithIntl(<UserSecuritySection {...props} access={{ kind: "manage" }} />);
    expect(await screen.findByText("Inactiva")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ud("security.mfa.action") })).toBeNull();
  });

  it("closes all sessions only after the confirmation", async () => {
    mocks.revokeAll.mockResolvedValue(2);
    const user = userEvent.setup();
    renderWithIntl(<UserSecuritySection {...props} access={{ kind: "manage" }} />);
    await user.click(await screen.findByRole("button", { name: ud("security.sessions.action") }));
    expect(mocks.revokeAll).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: ud("security.sessions.confirm") }));
    await waitFor(() => expect(mocks.revokeAll).toHaveBeenCalledWith("u1"));
  });

  it("resets two-step after the confirmation", async () => {
    mocks.mfaReset.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderWithIntl(<UserSecuritySection {...props} access={{ kind: "manage" }} />);
    await user.click(await screen.findByRole("button", { name: ud("security.mfa.action") }));
    await user.click(screen.getByRole("button", { name: ud("security.mfa.confirm") }));
    await waitFor(() => expect(mocks.mfaReset).toHaveBeenCalledWith("u1"));
  });

  it("validates the password, saves it, and offers closing the sessions afterwards", async () => {
    mocks.setPassword.mockResolvedValue(undefined);
    mocks.revokeAll.mockResolvedValue(2);
    const user = userEvent.setup();
    renderWithIntl(<UserSecuritySection {...props} access={{ kind: "manage" }} />);
    await user.click(screen.getByRole("button", { name: ud("security.password.action") }));
    await user.click(screen.getByRole("button", { name: ud("security.password.save") }));
    expect(await screen.findByText(ud("security.password.tooShort"))).toBeInTheDocument();
    expect(mocks.setPassword).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(ud("security.password.field")), "Orion-Club-2026!");
    await user.click(screen.getByRole("button", { name: ud("security.password.save") }));
    await waitFor(() =>
      expect(mocks.setPassword).toHaveBeenCalledWith("u1", "Orion-Club-2026!"),
    );
    expect(mocks.revokeAll).not.toHaveBeenCalled();
    await user.click(
      await screen.findByRole("button", { name: ud("security.password.closeSessions") }),
    );
    await waitFor(() => expect(mocks.revokeAll).toHaveBeenCalledWith("u1"));
  });

  it("explains an account without password when the reset answers ADMIN_USER_PASSWORD_NOT_SET", async () => {
    mocks.setPassword.mockRejectedValue(
      new ApiError("x", 409, { code: "ADMIN_USER_PASSWORD_NOT_SET" }),
    );
    const user = userEvent.setup();
    renderWithIntl(<UserSecuritySection {...props} access={{ kind: "manage" }} />);
    await user.click(screen.getByRole("button", { name: ud("security.password.action") }));
    await user.click(screen.getByRole("button", { name: ud("security.password.generate") }));
    await user.click(screen.getByRole("button", { name: ud("security.password.save") }));
    expect(
      await screen.findByText("No tiene una contraseña que restablecer."),
    ).toBeInTheDocument();
  });

  it("offers the reset when the person has a password", () => {
    renderWithIntl(
      <UserSecuritySection
        {...props}
        signInMethods={["password", "google"]}
        access={{ kind: "manage" }}
      />,
    );
    expect(screen.getByRole("button", { name: ud("security.password.action") })).toBeInTheDocument();
  });

  it("says how a Google and Apple only account signs in, with no reset", () => {
    renderWithIntl(
      <UserSecuritySection
        {...props}
        signInMethods={["apple", "google"]}
        access={{ kind: "manage" }}
      />,
    );
    expect(screen.getByText("No tiene contraseña: entra con Apple y Google.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ud("security.password.action") })).toBeNull();
  });

  it("says there is no way in when the account has no sign-in method", () => {
    renderWithIntl(
      <UserSecuritySection {...props} signInMethods={[]} access={{ kind: "manage" }} />,
    );
    expect(screen.getByText(ud("security.password.noMethod"))).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ud("security.password.action") })).toBeNull();
  });
});
