import React, { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import { TranslationsTabsField } from "@/components/forms/translations-tabs-field";
import type { CatalogTranslation } from "@/lib/types/catalog-translation";

afterEach(() => cleanup());

function Form({
  layout,
  initial = [],
  second = false,
}: {
  layout: "tabs" | "grid";
  initial?: CatalogTranslation[];
  second?: boolean;
}) {
  const [translations, setTranslations] = useState<CatalogTranslation[]>(initial);
  return (
    <NextIntlClientProvider locale="es" messages={messages}>
      <form data-testid="form">
        <TranslationsTabsField
          esContent={<input name="name" aria-label="Nombre" defaultValue="Penicilina" />}
          translations={translations}
          onTranslationsChange={setTranslations}
          legacyFieldNames
          layout={layout}
          includeDescription={second ? { key: "ideal", label: "Ideal", multiline: true } : false}
        />
      </form>
    </NextIntlClientProvider>
  );
}

const submitted = () => {
  const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
  return Object.fromEntries([...data.entries()].map(([k, v]) => [k, String(v)]));
};

describe("TranslationsTabsField", () => {
  it("keeps the tabs as the default layout", () => {
    render(<Form layout="tabs" />);
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(document.querySelector("[data-translations-grid]")).toBeNull();
  });

  it("grid layout shows the three languages at once, with no tabs", () => {
    render(<Form layout="grid" />);
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(document.querySelector("[data-translations-grid]")).not.toBeNull();
    expect(screen.getByLabelText("Nombre en English")).toBeInTheDocument();
    expect(screen.getByLabelText("Nombre en Français")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Nombre en Portugu/)).toBeInTheDocument();
    expect(screen.getAllByText("Sin traducir")).toHaveLength(3);
  });

  it("grid layout submits the same field names as the tabs", async () => {
    render(<Form layout="grid" />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Nombre en English"), "Penicillin");
    await user.type(screen.getByLabelText("Nombre en Français"), "Pénicilline");

    expect(submitted()).toMatchObject({
      name: "Penicilina",
      translation_en_name: "Penicillin",
      "translation_fr_name": "Pénicilline",
      "translation_pt-BR_name": "",
      translations_dirty: "1",
    });
    expect(screen.getAllByText("Traducido")).toHaveLength(2);
  });

  it("is not dirty until a language is typed, so saving Spanish never wipes the others", () => {
    render(<Form layout="grid" initial={[{ locale: "en", name: "Penicillin" }]} />);
    expect(submitted()).toMatchObject({ translation_en_name: "Penicillin", translations_dirty: "0" });
  });

  it("submits the second field (ideal) per language", async () => {
    render(<Form layout="grid" second />);
    await userEvent.setup().type(screen.getByLabelText("Ideal en English"), "Serve others");
    expect(submitted()).toMatchObject({ translation_en_ideal: "Serve others" });
  });
});
