// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import messages from "../../../../messages/es.json";
import { CatalogMultiSelect } from "./catalog-multi-select";

const options = [
  { id: 1, name: "Ácido fólico" },
  { id: 2, name: "Paracetamol" },
  { id: 9, name: "Otro", isOther: true },
];

function renderSelect(value: number[], onOtherTextChange = vi.fn()) {
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <CatalogMultiSelect
        label="Medicamentos"
        options={options}
        value={value}
        onChange={vi.fn()}
        otherLabel="¿Cuál es el otro medicamento?"
        onOtherTextChange={onOtherTextChange}
      />
    </NextIntlClientProvider>,
  );
  return onOtherTextChange;
}

describe("CatalogMultiSelect", () => {
  afterEach(cleanup);

  it("searches without accents and keeps the other entry in sight", () => {
    renderSelect([]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "acido" } });
    expect(screen.getByLabelText("Ácido fólico")).toBeTruthy();
    expect(screen.queryByLabelText("Paracetamol")).toBeNull();
    expect(screen.getByLabelText("Otro")).toBeTruthy();
  });

  it("asks for the text only when the other entry is selected", () => {
    renderSelect([1]);
    expect(screen.queryByLabelText("¿Cuál es el otro medicamento?")).toBeNull();
    cleanup();

    const onText = renderSelect([9]);
    fireEvent.change(screen.getByLabelText("¿Cuál es el otro medicamento?"), {
      target: { value: "Jarabe de hedera" },
    });
    expect(onText).toHaveBeenCalledWith("Jarabe de hedera");
  });
});
