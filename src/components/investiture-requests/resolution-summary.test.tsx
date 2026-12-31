import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../../messages/es.json";
import type { InvestitureRequestPerson, InvestitureResolution } from "@/lib/api/investiture-requests";
import { ResolutionSummary, hasUnapplied } from "./resolution-summary";

const empty: InvestitureResolution = {
  request_id: "r",
  invested: [],
  rejected_by_person: [],
  rejected_by_system: [],
  retired: [],
  blocked: [],
  already_resolved: [],
};

const people = [{ person_id: "p1", user_name: "Sofía Mendoza" }] as InvestitureRequestPerson[];

function view(resolution: InvestitureResolution) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="UTC">
      <ResolutionSummary resolution={resolution} people={people} />
    </NextIntlClientProvider>,
  );
}

describe("ResolutionSummary", () => {
  afterEach(() => cleanup());

  it("renders nothing when everything was applied", () => {
    const { container } = view(empty);
    expect(hasUnapplied(empty)).toBe(false);
    expect(container.firstChild).toBeNull();
  });

  it("names who was left out and why", () => {
    view({
      ...empty,
      blocked: [{ person_id: "p1", code: "INVESTITURE_REQUEST_NOT_ELIGIBLE" }],
      already_resolved: [{ person_id: "p2", status: "INVESTED" }],
    });
    expect(screen.getByText("Sin aplicar")).toBeTruthy();
    expect(screen.getByText("Sofía Mendoza")).toBeTruthy();
    expect(screen.getByText("Ya había sido resuelto")).toBeTruthy();
    expect(screen.getByText("Investido")).toBeTruthy();
  });
});
