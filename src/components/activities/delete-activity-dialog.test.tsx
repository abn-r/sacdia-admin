import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";

import { DeleteActivityDialog } from "./delete-activity-dialog";
import { TEST_MESSAGES } from "./test-messages";
import type { Activity } from "@/lib/api/activities";

const deleteActivityMock = vi.fn();
vi.mock("@/lib/api/activities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/activities")>()),
  deleteActivity: (...args: unknown[]) => deleteActivityMock(...args),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const ACTIVITY: Activity = {
  activity_id: 7,
  name: "Reunión directiva",
  club_id: 1,
  club_type_id: 2,
  club_section_id: 3,
  lat: 0,
  long: 0,
  activity_place: "Virtual",
  activity_type_id: 1,
  active: true,
  activity_date: "2026-11-25",
};

function renderDialog(activity: Activity, onSuccess = vi.fn()) {
  render(
    <NextIntlClientProvider locale="es" messages={TEST_MESSAGES}>
      <DeleteActivityDialog open onOpenChange={vi.fn()} activity={activity} onSuccess={onSuccess} />
    </NextIntlClientProvider>,
  );
  return onSuccess;
}

describe("DeleteActivityDialog", () => {
  it("names the activity, the report it leaves and the roll it loses", () => {
    renderDialog({ ...ACTIVITY, attendees: ["u1", "u2", "u3"] });

    expect(screen.getByText("¿Eliminar «Reunión directiva»?")).toBeInTheDocument();
    expect(screen.getByText(/sale del informe del trimestre oct–dic 2026/)).toBeInTheDocument();
    expect(screen.getByText(/Se pierde su lista de asistencia \(3 personas\)/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eliminar" })).toBeInTheDocument();
  });

  it("for a series session removes only that session", () => {
    renderDialog({ ...ACTIVITY, activity_series_id: 5 });

    expect(screen.getByText("¿Eliminar la sesión del 25 de noviembre de 2026?")).toBeInTheDocument();
    expect(screen.getByText(/Solo se elimina esta sesión; las demás de «Reunión directiva» no cambian/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eliminar solo esta sesión" })).toBeInTheDocument();
  });

  it("deletes and reports success", async () => {
    deleteActivityMock.mockResolvedValue({});
    const onSuccess = renderDialog(ACTIVITY);

    await userEvent.setup().click(screen.getByRole("button", { name: "Eliminar" }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(deleteActivityMock).toHaveBeenCalledWith(7);
  });
});
