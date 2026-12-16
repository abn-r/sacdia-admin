import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import messages from "../../../messages/es.json";
import type { FolderEvidence } from "@/lib/api/annual-folders";
import { EvidenceInlineViewer, evidenceKind } from "./evidence-inline-viewer";

const image: FolderEvidence = {
  evidence_id: "image-1",
  annual_folder_id: "folder-1",
  section_id: "section-1",
  file_url: "https://files.test/evidence.png?signature=123",
  file_name: "evidence.png",
  description: null,
  uploaded_at: null,
  uploaded_by: "Uploader",
};
const pdf: FolderEvidence = {
  ...image,
  evidence_id: "pdf-1",
  file_url: "https://files.test/evidence.pdf?signature=123",
  file_name: "evidence.pdf",
};
const other: FolderEvidence = {
  ...image,
  evidence_id: "doc-1",
  file_url: "https://files.test/evidence.docx",
  file_name: "evidence.docx",
};

function renderViewer(evidences: FolderEvidence[], index = 0, onIndexChange = vi.fn()) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <EvidenceInlineViewer evidences={evidences} index={index} onIndexChange={onIndexChange} />
    </NextIntlClientProvider>,
  );
}

describe("EvidenceInlineViewer", () => {
  afterEach(() => cleanup());

  it("classifies evidences by file name or URL", () => {
    expect(evidenceKind(image)).toBe("image");
    expect(evidenceKind(pdf)).toBe("pdf");
    expect(evidenceKind(other)).toBe("other");
  });

  it("shows the image large, with no download, no original link and no zoom dialog", () => {
    renderViewer([image]);
    expect(screen.getByAltText("evidence.png")).toBeInTheDocument();
    expect(screen.getByText("Solo se ve, no se descarga")).toBeInTheDocument();
    expect(document.querySelector("a")).toBeNull();
    expect(screen.queryByText(/Descargar|Abrir original|Abrir aparte/)).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says there is no preview for other files instead of offering a download", () => {
    renderViewer([other]);
    expect(screen.getByText("No hay vista previa de este archivo")).toBeInTheDocument();
    expect(document.querySelector("a")).toBeNull();
  });

  it("walks the evidences with the arrows and the thumbnails", async () => {
    const user = userEvent.setup();
    const onIndexChange = vi.fn();
    renderViewer([image, other], 0, onIndexChange);
    expect(screen.getByText("1 de 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Evidencia siguiente" }));
    expect(onIndexChange).toHaveBeenCalledWith(1);
    await user.click(screen.getByRole("button", { name: "evidence.docx" }));
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
  });
});
