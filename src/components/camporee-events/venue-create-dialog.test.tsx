import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import messages from "../../../messages/es.json";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/camporee-venues/actions", () => ({
  createCamporeeVenueAction: vi.fn().mockResolvedValue({ venue: { camporee_venue_id: 1, name: "QA Explanada" } }),
}));

import { VenueCreateDialog } from "./venue-create-dialog";

afterEach(cleanup);

describe("VenueCreateDialog", () => {
  it("closes itself after creating the venue", async () => {
    const onOpenChange = vi.fn();
    const onCreated = vi.fn();
    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <VenueCreateDialog open onOpenChange={onOpenChange} camporeeId={5} onCreated={onCreated} />
      </NextIntlClientProvider>,
    );

    await userEvent.type(screen.getByLabelText(/Nombre/), "QA Explanada");
    await userEvent.click(screen.getByRole("button", { name: "Crear sede" }));

    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
