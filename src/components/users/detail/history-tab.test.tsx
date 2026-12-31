import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { ApiError } from "@/lib/api/client";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const getHistory = vi.fn();
vi.mock("@/lib/api/admin-users", () => ({
  getAdminUserHistoryFromClient: (...args: unknown[]) => getHistory(...args),
}));

import messages from "../../../../messages/es.json";
import { UserHistoryTab } from "./history-tab";

const TODAY = "2026-12-06";
const lucia = { user_id: "a1", name: "Lucía", paternal_last_name: "Gómez" };

function item(
  id: string,
  kind: string,
  created_at: string,
  details: Record<string, string | number | boolean | null> = {},
  actor: typeof lucia | null = lucia,
) {
  return { audit_log_id: id, kind, actor, created_at, details };
}

function renderTab() {
  return render(
    <NextIntlClientProvider locale="es" messages={messages as never} onError={() => {}}>
      <UserHistoryTab userId="user-1" today={TODAY} />
    </NextIntlClientProvider>,
  );
}

describe("UserHistoryTab", () => {
  beforeEach(() => getHistory.mockReset());
  afterEach(cleanup);

  it("words each known kind and groups by day", async () => {
    getHistory.mockResolvedValue({
      items: [
        item("9", "USER_MFA_RESET", "2026-12-06T18:00:00.000Z"),
        item("8", "RBAC_GLOBAL_ROLE_ASSIGNED", "2026-12-06T17:00:00.000Z", { role_name: "admin" }),
        item("7", "USER_UPDATED", "2026-12-05T17:00:00.000Z", { fields: "active", active: false }),
        item("6", "USER_SESSIONS_REVOKED_ALL", "2026-12-01T17:00:00.000Z", { count: 3 }, null),
      ],
      next_cursor: null,
    });
    renderTab();

    expect(await screen.findByText(/reinició la verificación en dos pasos/)).toBeInTheDocument();
    expect(screen.getByText(/asignó el rol/)).toBeInTheDocument();
    expect(screen.getByText(/desactivó la cuenta/)).toBeInTheDocument();
    expect(screen.getByText(/cerró las 3 sesiones abiertas/)).toBeInTheDocument();
    expect(screen.getByText("Hoy")).toBeInTheDocument();
    expect(screen.getByText("Ayer")).toBeInTheDocument();
    // No actor = the system.
    expect(screen.getByText("Sistema")).toBeInTheDocument();
    expect(getHistory).toHaveBeenCalledWith("user-1", { limit: 25, cursor: null });
  });

  it("an unknown kind and a USER_UPDATED with fields get a label instead of breaking", async () => {
    getHistory.mockResolvedValue({
      items: [
        item("2", "SOMETHING_NEW", "2026-12-06T18:00:00.000Z"),
        item("1", "USER_UPDATED", "2026-12-06T17:00:00.000Z", {
          fields: "access_app,approval_status",
          active: null,
        }),
      ],
      next_cursor: null,
    });
    renderTab();

    expect(await screen.findByText(/registró un cambio en la cuenta/)).toBeInTheDocument();
    expect(screen.getByText("acceso a la app, aprobación")).toBeInTheDocument();
  });

  it("«Ver más» follows next_cursor and appends", async () => {
    getHistory
      .mockResolvedValueOnce({
        items: [item("9", "USER_PASSWORD_SET", "2026-12-06T18:00:00.000Z")],
        next_cursor: "9",
      })
      .mockResolvedValueOnce({
        items: [item("5", "USER_APPROVED", "2026-12-02T18:00:00.000Z")],
        next_cursor: null,
      });
    const user = userEvent.setup();
    renderTab();

    await user.click(await screen.findByRole("button", { name: "Ver más" }));

    await waitFor(() => expect(getHistory).toHaveBeenLastCalledWith("user-1", { limit: 25, cursor: "9" }));
    expect(await screen.findByText(/aprobó la cuenta/)).toBeInTheDocument();
    expect(screen.getByText(/definió una contraseña nueva/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver más" })).not.toBeInTheDocument();
  });

  it("shows an empty state, and an error is never an empty history", async () => {
    getHistory.mockResolvedValueOnce({ items: [], next_cursor: null });
    renderTab();
    expect(await screen.findByText("Sin movimientos todavía")).toBeInTheDocument();
    cleanup();

    getHistory.mockRejectedValueOnce(new ApiError("boom", 500, {}));
    renderTab();
    await waitFor(() => expect(screen.queryByText("Sin movimientos todavía")).not.toBeInTheDocument());
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});
