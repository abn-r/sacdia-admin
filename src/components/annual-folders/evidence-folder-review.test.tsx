import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { AnnualFolder, SectionEvaluation } from "@/lib/api/annual-folders";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};

let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/dashboard/clubs/evidence-folders/f1",
  useSearchParams: () => new URLSearchParams(search),
}));

vi.mock("@/lib/auth/screen-catalog/use-screen-access", () => ({
  useScreenAccess: () => ({ canViewScreen: () => true, canCapability: () => true }),
}));

const mocks = vi.hoisted(() => ({
  getFolder: vi.fn(),
  getFolderEvaluations: vi.fn(),
  evaluateSection: vi.fn(),
  confirmUnionSection: vi.fn(),
  reopenSection: vi.fn(),
  closeFolder: vi.fn(),
  setEvidenceReviewerNote: vi.fn(),
}));
vi.mock("@/lib/api/annual-folders", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/annual-folders")>()),
  ...mocks,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { EvidenceFolderReview } from "./evidence-folder-review";
import { ApiError } from "@/lib/api/client";

const evidence = (id: string, name: string) => ({
  evidence_id: id,
  annual_folder_id: "f1",
  section_id: "s1",
  file_url: `https://files.example.org/${name}`,
  file_name: name,
  description: null,
  uploaded_at: "2026-11-12T10:00:00Z",
  uploaded_by: "Paola Núñez",
});

function folder(overrides: Partial<AnnualFolder> = {}): AnnualFolder {
  return {
    annual_folder_id: "f1",
    club_enrollment_id: "e1",
    folder_template_id: "t1",
    status: "under_evaluation",
    submitted_at: null,
    closed_at: null,
    created_at: null,
    local_camporee_id: null,
    union_camporee_id: null,
    requires_union_confirmation: true,
    total_earned_points: 270,
    total_max_points: 2000,
    minimum_points: 1000,
    closing_date: "2099-01-15",
    situation: "por_evaluar",
    closable: false,
    template: { template_id: "t1", name: "Carpeta Conquistadores 2026" },
    club_enrollment: {
      club_enrollment_id: "e1",
      club_section_id: 1,
      ecclesiastical_year_id: 1,
      status: "active",
      club_section: {
        club_section_id: 1,
        name: "Conquistadores",
        club_type: { name: "Conquistadores" },
        club: { club_id: 1, name: "Club Orión", local_field: { local_field_id: 1, name: "Campo Valle Norte", union: { union_id: 1, name: "Asociación Valle Alto" } } },
      },
      ecclesiastical_year: { year_id: 1, start_date: "2026-01-01", end_date: "2026-12-31", label: "2026" },
    },
    sections: [
      { section_id: "s1", name: "Servicio a la comunidad", description: null, order: 1, required: true, max_points: 400,
        evaluation: { evaluation_id: "ev1", status: "SUBMITTED", earned_points: 0, max_points: 400, notes: null },
        evidences: [evidence("a", "limpieza-parque.jpg"), evidence("b", "lista-de-asistencia.pdf")] },
      { section_id: "s2", name: "Servicio a la iglesia", description: null, order: 2, required: true, max_points: 400,
        evaluation: { evaluation_id: "ev2", status: "SUBMITTED", earned_points: 0, max_points: 400, notes: null },
        evidences: [evidence("c", "visita.jpg")] },
      { section_id: "s3", name: "Evangelismo", description: null, order: 3, required: true, max_points: 400,
        evaluation: { evaluation_id: "ev3", status: "PREAPPROVED_LF", earned_points: 360, max_points: 400, notes: null },
        history: [
          { event: "submitted", level: "club", actor: { user_id: "u1", name: "Paola Núñez" }, earned_points: null, reason: null, created_at: "2026-11-12T10:00:00Z" },
          { event: "validated", level: "local_field", actor: { user_id: "u2", name: "Mateo Herrera" }, earned_points: 360, reason: null, created_at: "2026-11-14T10:00:00Z" },
        ],
        evidences: [evidence("d", "informe.pdf")] },
      { section_id: "s4", name: "Investidura", description: null, order: 4, required: false, max_points: 300,
        evaluation: null, evidences: [] },
    ],
    ...overrides,
  } as AnnualFolder;
}

function renderReview(props: { canEvaluate?: boolean; canConfirmUnion?: boolean } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="es" messages={messages}>
        <EvidenceFolderReview
          folderId="f1"
          canEvaluate={props.canEvaluate ?? true}
          canConfirmUnion={props.canConfirmUnion ?? false}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  search = "";
  mocks.getFolder.mockResolvedValue(folder());
  mocks.getFolderEvaluations.mockResolvedValue([] as SectionEvaluation[]);
  mocks.evaluateSection.mockResolvedValue({});
  mocks.confirmUnionSection.mockResolvedValue({});
  mocks.closeFolder.mockResolvedValue({});
  mocks.reopenSection.mockResolvedValue({});
  mocks.setEvidenceReviewerNote.mockResolvedValue({});
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("EvidenceFolderReview", () => {
  it("shows one chip per apartado and never the old stacked labels", async () => {
    renderReview();
    const list = await screen.findByRole("listbox");
    expect(within(list).getAllByRole("option")).toHaveLength(4);
    expect(within(list).getAllByText("Por evaluar")).toHaveLength(2);
    expect(within(list).getByText("En unión")).toBeInTheDocument();
    expect(within(list).getByText("Sin enviar")).toBeInTheDocument();
    for (const stacked of ["Requerida", "Pendiente", "Pendiente de envío"]) {
      expect(screen.queryByText(stacked)).not.toBeInTheDocument();
    }
  });

  it("shows the facts of the folder: points, apartados, minimum and deadline", async () => {
    renderReview();
    const facts = await screen.findByRole("group", { name: "Resumen de la carpeta" });
    expect(within(facts).getByText("Puntos")).toBeInTheDocument();
    expect(within(facts).getByText(/de 2,000/)).toBeInTheDocument();
    expect(within(facts).getByText("Faltan 730 para el mínimo")).toBeInTheDocument();
    expect(within(facts).getByText(/de 4 evaluados/)).toBeInTheDocument();
    expect(within(facts).getByText("1 espera a la unión")).toBeInTheDocument();
    expect(within(facts).getByText("Mínimo")).toBeInTheDocument();
    expect(within(facts).getByText("Plazo")).toBeInTheDocument();
  });

  it("opens on the first apartado to evaluate, with its evidence inline and no way to download it", async () => {
    renderReview();
    expect(await screen.findByRole("heading", { name: "Servicio a la comunidad" })).toBeInTheDocument();
    expect(await screen.findByAltText("limpieza-parque.jpg")).toBeInTheDocument();
    expect(screen.getByText("Solo se ve, no se descarga")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Ver como club/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Descargar/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Abrir original|Abrir aparte|Descargar/)).not.toBeInTheDocument();
    expect(document.querySelector("a[href*='files.example.org'], a[download]")).toBeNull();
    // Thumbnails and ← → walk the evidences of the apartado.
    await userEvent.click(screen.getByRole("button", { name: "Evidencia siguiente" }));
    expect(screen.getByText("2 de 2")).toBeInTheDocument();
  });

  it("walks the apartados with j and k", async () => {
    const user = userEvent.setup();
    renderReview();
    await screen.findByRole("heading", { name: "Servicio a la comunidad" });
    await user.keyboard("j");
    expect(await screen.findByRole("heading", { name: "Servicio a la iglesia" })).toBeInTheDocument();
    await user.keyboard("k");
    expect(await screen.findByRole("heading", { name: "Servicio a la comunidad" })).toBeInTheDocument();
  });

  it("rejects points above the maximum without calling the API", async () => {
    const user = userEvent.setup();
    renderReview();
    const points = await screen.findByLabelText("Puntos");
    await user.type(points, "500");
    await user.click(screen.getByRole("button", { name: "Guardar y siguiente" }));
    expect(await screen.findByText("No puede superar 400 pts.")).toBeInTheDocument();
    expect(mocks.evaluateSection).not.toHaveBeenCalled();
  });

  it("validates with points and a note, and moves on to the next apartado", async () => {
    const user = userEvent.setup();
    renderReview();
    await user.type(await screen.findByLabelText("Puntos"), "360");
    await user.type(screen.getByLabelText("Nota (opcional)"), "Buen trabajo");
    await user.click(screen.getByRole("button", { name: "Guardar y siguiente" }));
    await waitFor(() =>
      expect(mocks.evaluateSection).toHaveBeenCalledWith("f1", "s1", {
        earned_points: 360,
        notes: "Buen trabajo",
      }),
    );
    const heading = await screen.findByRole("heading", { name: "Servicio a la iglesia" });
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it("lets the field reject a submitted apartado with a reason of at least 5 characters", async () => {
    const user = userEvent.setup();
    renderReview();
    await screen.findByLabelText("Puntos");
    await user.click(screen.getByRole("button", { name: "Rechazar" }));
    const confirm = await screen.findByRole("button", { name: "Confirmar rechazo" });
    await user.type(screen.getByLabelText("Motivo del rechazo"), "no");
    await user.click(confirm);
    expect(await screen.findByText("El motivo necesita al menos 5 caracteres.")).toBeInTheDocument();
    expect(mocks.evaluateSection).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Motivo del rechazo"));
    await user.type(screen.getByLabelText("Motivo del rechazo"), "Las fotos son de 2025");
    await user.click(confirm);
    await waitFor(() =>
      expect(mocks.evaluateSection).toHaveBeenCalledWith("f1", "s1", {
        decision: "REJECTED",
        reason: "Las fotos son de 2025",
      }),
    );
    expect(mocks.confirmUnionSection).not.toHaveBeenCalled();
  });

  it("lets the union confirm what the field validated", async () => {
    const user = userEvent.setup();
    search = "focus=union";
    renderReview({ canEvaluate: true, canConfirmUnion: true });
    expect(await screen.findByRole("heading", { name: "Evangelismo" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() =>
      expect(mocks.confirmUnionSection).toHaveBeenCalledWith("f1", "s3", { decision: "APPROVED" }),
    );
  });

  it("asks for a reason before the union rejects, and sends it as REJECTED_OVERRIDE", async () => {
    const user = userEvent.setup();
    search = "focus=union";
    renderReview({ canEvaluate: true, canConfirmUnion: true });
    expect(await screen.findByRole("heading", { name: "Evangelismo" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Rechazar" }));
    expect(mocks.confirmUnionSection).not.toHaveBeenCalled();
    await user.type(await screen.findByLabelText("Motivo del rechazo"), "Las evidencias son de 2025");
    await user.click(screen.getByRole("button", { name: "Confirmar rechazo" }));
    await waitFor(() =>
      expect(mocks.confirmUnionSection).toHaveBeenCalledWith("f1", "s3", {
        decision: "REJECTED_OVERRIDE",
        notes: "Las evidencias son de 2025",
      }),
    );
  });

  it("disables the union decision for the field, with no reason text and no title", async () => {
    search = "focus=union";
    renderReview({ canEvaluate: true, canConfirmUnion: false });
    await screen.findByRole("listbox");
    await userEvent.click(screen.getByRole("option", { name: /Evangelismo/ }));
    const confirm = await screen.findByRole("button", { name: "Confirmar" });
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAttribute("aria-disabled", "true");
    expect(confirm).not.toHaveAttribute("title");
    expect(screen.getByRole("button", { name: "Rechazar" })).toBeDisabled();
    expect(screen.getByText(/La dirección de la unión los confirma o los rechaza/)).toBeInTheDocument();
  });

  it("disables everything for a reader that only consults (division)", async () => {
    renderReview({ canEvaluate: false, canConfirmUnion: false });
    await screen.findByLabelText("Puntos");
    expect(screen.getByLabelText("Puntos")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Guardar y siguiente" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Rechazar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Cerrar carpeta/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Añadir nota del revisor" })).toBeDisabled();
    expect(screen.getByText(/Tu rol consulta: sin acciones/)).toBeInTheDocument();
    for (const button of screen.getAllByRole("button", { name: /Guardar y siguiente|Rechazar|Cerrar carpeta/ })) {
      expect(button).not.toHaveAttribute("title");
    }
  });

  it("keeps «Cerrar carpeta» disabled while the server says the folder is not closable", async () => {
    renderReview();
    const close = await screen.findByRole("button", { name: /Cerrar carpeta/ });
    expect(close).toBeDisabled();
    expect(close).toHaveAttribute("aria-disabled", "true");
    expect(close).not.toHaveAttribute("title");
  });

  it("closes a closable folder after a confirmation that warns what stays at 0", async () => {
    const user = userEvent.setup();
    mocks.getFolder.mockResolvedValue(folder({ closable: true, situation: "lista_para_cerrar" }));
    renderReview();
    await user.click(await screen.findByRole("button", { name: /Cerrar carpeta/ }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/Quedan con 0 puntos: 1 apartado opcional sin enviar/)).toBeInTheDocument();
    expect(mocks.closeFolder).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Cerrar carpeta" }));
    await waitFor(() => expect(mocks.closeFolder).toHaveBeenCalledWith("f1"));
  });

  it("shows the message of ANNUAL_FOLDER_NOT_CLOSABLE (409) and keeps the dialog open", async () => {
    const user = userEvent.setup();
    mocks.getFolder.mockResolvedValue(folder({ closable: true }));
    mocks.closeFolder.mockRejectedValue(new ApiError("conflict", 409, { code: "ANNUAL_FOLDER_NOT_CLOSABLE" }));
    renderReview();
    await user.click(await screen.findByRole("button", { name: /Cerrar carpeta/ }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Cerrar carpeta" }));
    expect(await within(dialog).findByText(/La carpeta ya no se puede cerrar/)).toBeInTheDocument();
  });

  it("saves a reviewer note on the evidence that is shown", async () => {
    const user = userEvent.setup();
    renderReview();
    await user.click(await screen.findByRole("button", { name: "Añadir nota del revisor" }));
    await user.type(screen.getByLabelText("Nota del revisor"), "Foto borrosa");
    await user.click(screen.getByRole("button", { name: "Guardar nota" }));
    await waitFor(() => expect(mocks.setEvidenceReviewerNote).toHaveBeenCalledWith("a", "Foto borrosa"));
  });

  it("lists the history of the apartado with who did what", async () => {
    search = "focus=union";
    renderReview({ canEvaluate: true, canConfirmUnion: true });
    expect(await screen.findByRole("heading", { name: "Evangelismo" })).toBeInTheDocument();
    const history = screen.getByRole("region", { name: "Historial del apartado" });
    expect(within(history).getByText(/Enviado por el club/)).toBeInTheDocument();
    expect(within(history).getByText(/Mateo Herrera/)).toBeInTheDocument();
    expect(within(history).getByText(/360 puntos/)).toBeInTheDocument();
  });

  it("offers «Volver a los apartados» for the narrow layout", async () => {
    renderReview();
    expect(await screen.findByRole("button", { name: "Volver a los apartados" })).toBeInTheDocument();
  });

  it("shows a load failure as an error, not as an empty folder", async () => {
    mocks.getFolder.mockRejectedValue(new Error("boom"));
    renderReview();
    expect(await screen.findByText("No pudimos cargar la carpeta")).toBeInTheDocument();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("heads the list with the number of apartados and how many are evaluated", async () => {
    renderReview();
    await screen.findByRole("heading", { name: "Servicio a la comunidad" });
    expect(screen.getByRole("heading", { level: 2, name: /^Apartados\s*4$/ })).toBeInTheDocument();
    expect(screen.getByText("0 de 4 evaluados")).toBeInTheDocument();
  });

  it("hides the folder header, summary and footnote below lg once the panel is open, keeping the way back", async () => {
    const user = userEvent.setup();
    renderReview();
    await screen.findByRole("heading", { name: "Servicio a la comunidad" });
    const summary = screen.getByRole("group", { name: "Resumen de la carpeta" });
    expect(summary.parentElement?.className).not.toContain("max-lg:hidden");
    await user.click(screen.getByRole("option", { name: /Servicio a la iglesia/ }));
    expect(summary.parentElement?.className).toContain("max-lg:hidden");
    expect(screen.getByText(/Se decide por apartado/).closest("p")?.className).toContain("max-lg:hidden");
    await user.click(screen.getByRole("button", { name: "Volver a los apartados" }));
    expect(summary.parentElement?.className).not.toContain("max-lg:hidden");
  });

  it("says the folder is outside the territory on a 403, with a way back", async () => {
    mocks.getFolder.mockRejectedValue(new ApiError("Forbidden", 403, null));
    renderReview();
    expect(await screen.findByText("Esta carpeta está fuera de tu territorio.")).toBeInTheDocument();
    expect(screen.queryByText("No pudimos cargar la carpeta")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Volver a las carpetas" })).toHaveAttribute(
      "href",
      "/dashboard/clubs/evidence-folders",
    );
  });

  it("explains a folder without apartados and links to the templates", async () => {
    mocks.getFolder.mockResolvedValue(folder({ sections: [] }));
    renderReview();
    expect(await screen.findByText("Esta carpeta no trae apartados.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver plantillas" })).toHaveAttribute(
      "href",
      "/dashboard/clubs/evidence-folders/templates",
    );
  });

  it("disables the reviewer note of a closed folder", async () => {
    mocks.getFolder.mockResolvedValue(folder({ status: "closed", closed_at: "2026-12-01T10:00:00Z", situation: "cerrada" }));
    renderReview();
    expect(await screen.findByRole("button", { name: "Añadir nota del revisor" })).toBeDisabled();
  });

  it("only swallows ← → when it actually changes the evidence, and never while typing", async () => {
    const user = userEvent.setup();
    renderReview();
    await screen.findByRole("heading", { name: "Servicio a la comunidad" });
    const swallowed = (key: string, target: HTMLElement = document.body) => {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(swallowed("ArrowRight")).toBe(true);
    // The second apartado has a single evidence: nothing to step to.
    await user.keyboard("j");
    await screen.findByRole("heading", { name: "Servicio a la iglesia" });
    expect(swallowed("ArrowRight")).toBe(false);
    await user.keyboard("k");
    await user.click(screen.getByRole("button", { name: "Añadir nota del revisor" }));
    expect(swallowed("ArrowRight", screen.getByLabelText("Nota del revisor"))).toBe(false);
  });

  it("writes the organization in the history and never ends a rejection without reason in a dangling separator", async () => {
    mocks.getFolder.mockResolvedValue(
      folder({
        sections: folder().sections!.map((section) =>
          section.section_id === "s3"
            ? {
                ...section,
                evaluation: { evaluation_id: "ev3", status: "REJECTED", earned_points: 0, max_points: 400, notes: null },
                history: [
                  ...section.history!,
                  { event: "confirmed", level: "union", actor: { user_id: "u3", name: "Ana Salas" }, earned_points: null, reason: null, created_at: "2026-11-15T10:00:00Z" },
                  { event: "rejected", level: "union", actor: { user_id: "u3", name: "Ana Salas" }, earned_points: null, reason: null, created_at: "2026-11-16T10:00:00Z" },
                ],
              }
            : section,
        ),
      }),
    );
    search = "focus=union";
    renderReview({ canEvaluate: true, canConfirmUnion: true });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("option", { name: /Evangelismo/ }));
    const history = screen.getByRole("region", { name: "Historial del apartado" });
    const lines = within(history).getAllByRole("listitem").map((li) => li.textContent ?? "");
    expect(lines.some((l) => /Confirmado por Ana Salas \(Asociación Valle Alto\)/.test(l))).toBe(true);
    expect(lines.some((l) => /Validado por Mateo Herrera \(Campo Valle Norte\)/.test(l))).toBe(true);
    const rejected = lines.find((l) => l.startsWith("Rechazado por Ana Salas")) ?? "";
    expect(rejected).toMatch(/^Rechazado por Ana Salas \(Asociación Valle Alto\) · \d/);
    expect(rejected).not.toMatch(/·\s*·/);
  });
});
