import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import esMessages from "../../../messages/es.json";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), back: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const create = vi.fn();
vi.mock("@/lib/api/resources", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/resources")>()),
  createResource: (body: FormData) => create(body),
}));

import { UploadSheet } from "./upload-sheet";

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

function renderSheet() {
  render(
    <NextIntlClientProvider
      locale="es"
      messages={{ ops: { resources: esMessages.ops.resources }, shared: esMessages.shared }}
      timeZone="America/Mexico_City"
    >
      <UploadSheet
        targets={[{ level: "local_field", nodes: [{ id: 7, name: "Campo Valle Alto", context: null }] }]}
        categories={[]}
        categoriesFailed={false}
        clubTypes={[{ club_type_id: 2, name: "Conquistadores" }]}
        actorName="Mateo Herrera"
      />
    </NextIntlClientProvider>,
  );
}

function fileInput() {
  return document.querySelector<HTMLInputElement>("[data-upload] input[type='file']")!;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("UploadSheet", () => {
  it("accepts exactly the backend's file types (F3)", () => {
    renderSheet();
    expect(fileInput().accept).toBe(".pdf,.doc,.docx,.xls,.xlsx,.mp3,.wav,.ogg,.jpg,.jpeg,.png,.webp");
  });

  it("explains a rejected extension and does not upload it", async () => {
    renderSheet();
    fireEvent.change(fileInput(), { target: { files: [new File(["x"], "deck.pptx")] } });
    expect(await screen.findByText(/no acepta archivos \.pptx/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Subir recurso" }));
    expect(create).not.toHaveBeenCalled();
  });

  it("names the title from the file and sends one multipart request with the scope", async () => {
    create.mockResolvedValue({ resource_id: "r1" });
    renderSheet();
    fireEvent.change(fileInput(), { target: { files: [new File(["x"], "programa-campamento.pdf")] } });
    expect(screen.getByLabelText("Título")).toHaveValue("Programa campamento");
    fireEvent.click(screen.getByRole("button", { name: "Subir recurso" }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    const body = create.mock.calls[0][0] as FormData;
    expect(body.get("resource_type")).toBe("document");
    expect(body.get("scope_level")).toBe("local_field");
    expect(body.get("scope_id")).toBe("7");
    expect(body.get("file")).toBeInstanceOf(File);
  });

  it("asks for a title before uploading a text", async () => {
    renderSheet();
    fireEvent.click(screen.getByRole("radio", { name: /Texto/ }));
    fireEvent.click(screen.getByRole("button", { name: "Subir recurso" }));
    expect(await screen.findByText("Escribe un título.")).toBeInTheDocument();
    expect(screen.getByText("Escribe el texto.")).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });
});
