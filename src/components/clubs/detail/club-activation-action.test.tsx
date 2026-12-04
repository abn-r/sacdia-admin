import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../../messages/es.json";

const { mockDeactivate, mockReactivate, mockRefresh } = vi.hoisted(() => ({
  mockDeactivate: vi.fn(),
  mockReactivate: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock("@/lib/clubs/actions", () => ({
  deactivateClubAction: mockDeactivate,
  reactivateClubAction: mockReactivate,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh, push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ClubActivationAction } from "@/components/clubs/detail/club-activation-action";

const copy = messages.people.clubDetail.activation;

function renderAction(active: boolean) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} onError={() => {}}>
      <ClubActivationAction clubId={7} clubName="Club Orión" active={active} />
    </NextIntlClientProvider>,
  );
}

describe("ClubActivationAction", () => {
  beforeEach(() => {
    mockDeactivate.mockReset();
    mockReactivate.mockReset();
    mockRefresh.mockReset();
  });
  afterEach(cleanup);

  it("deactivates an active club after confirming", async () => {
    mockDeactivate.mockResolvedValue({ success: "ok" });
    const user = userEvent.setup();
    renderAction(true);

    await user.click(screen.getByRole("button", { name: copy.deactivate }));
    expect(mockDeactivate).not.toHaveBeenCalled();
    await user.click(await screen.findByRole("button", { name: copy.deactivateConfirm }));

    await waitFor(() => expect(mockDeactivate).toHaveBeenCalledWith(7));
    expect(mockReactivate).not.toHaveBeenCalled();
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("reactivates an inactive club", async () => {
    mockReactivate.mockResolvedValue({ success: "ok" });
    const user = userEvent.setup();
    renderAction(false);

    await user.click(screen.getByRole("button", { name: copy.reactivate }));
    await user.click(await screen.findByRole("button", { name: copy.reactivateConfirm }));

    await waitFor(() => expect(mockReactivate).toHaveBeenCalledWith(7));
    expect(mockDeactivate).not.toHaveBeenCalled();
  });

  it("keeps the dialog open with the error when the server refuses", async () => {
    mockDeactivate.mockResolvedValue({ error: "No se pudo desactivar el club" });
    const user = userEvent.setup();
    renderAction(true);

    await user.click(screen.getByRole("button", { name: copy.deactivate }));
    await user.click(await screen.findByRole("button", { name: copy.deactivateConfirm }));

    expect(await screen.findByText("No se pudo desactivar el club")).toBeTruthy();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
