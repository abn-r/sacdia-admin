import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import messages from "../../../messages/es.json";

const searchMock = vi.fn();
vi.mock("@/lib/membership/section-options", () => ({
  searchClubSectionOptions: (term: string) => searchMock(term),
}));

import { SectionSearchSelect } from "@/components/membership/section-search-select";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// cmdk measures the list on mount.
class RO {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= RO as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};

function setup(onChange = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="es" messages={messages}>
        <SectionSearchSelect
          id="s"
          value={20}
          options={[{ club_section_id: 20, label: "Club Halcones · Aventureros", mode: "approve" }]}
          placeholder="Seleccionar sección"
          onChange={onChange}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  return { onChange };
}

describe("SectionSearchSelect", () => {
  it("shows the selected club · section and searches the API after the debounce", async () => {
    searchMock.mockResolvedValue([
      { club_section_id: 77, label: "Club Lejano · Conquistadores", mode: "approve" },
    ]);
    const { onChange } = setup();
    const trigger = screen.getByRole("combobox");
    expect(trigger).toHaveTextContent("Club Halcones · Aventureros");
    await userEvent.click(trigger);
    await userEvent.type(screen.getByPlaceholderText("Buscar club o sección"), "lejano");

    expect(await screen.findByText("Conquistadores")).toBeInTheDocument();
    expect(searchMock).toHaveBeenCalledWith("lejano");
    expect(searchMock).not.toHaveBeenCalledWith("l");

    await userEvent.click(screen.getByText("Conquistadores"));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(77));
  });
});
