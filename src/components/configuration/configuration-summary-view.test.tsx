import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { createTranslator } from "next-intl";
import messages from "../../../messages/es.json";
import type { ConfigurationSummary } from "@/lib/configuration/summary";

vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) =>
    createTranslator({ locale: "es", messages, namespace: namespace as never }),
  getFormatter: async () => ({ dateTime: () => "10 jun 2026" }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

import { ConfigurationSummaryView } from "./configuration-summary-view";

function summaryWith(withoutPastor: string[]): ConfigurationSummary {
  return {
    investiture: {
      status: "ok",
      data: {
        kind: "fields",
        lines: [],
        pastors: { withoutPastor, stale: 0 },
      },
    },
    achievements: null,
    variables: null,
    links: { evidenceTemplates: false, scoringCategories: false, roleRequirements: false },
    today: "2026-06-10",
  };
}

async function renderSummary(withoutPastor: string[]) {
  const view = await ConfigurationSummaryView({ summary: summaryWith(withoutPastor) });
  return render(view);
}

describe("ConfigurationSummaryView investiture pastors line", () => {
  afterEach(() => cleanup());

  it("lists every district name when 4 or fewer lack a pastor", async () => {
    const { container } = await renderSummary(["Norte", "Sur", "Este", "Oeste"]);

    expect(container).toHaveTextContent("4 distritos sin pastor (Norte, Sur, Este, Oeste)");
    expect(container).not.toHaveTextContent(/y \d+ más/);
  });

  it("shows the first 3 names and «y N más» when more than 4 lack a pastor", async () => {
    const { container } = await renderSummary(["Norte", "Sur", "Este", "Oeste", "Centro", "Valle"]);

    expect(container).toHaveTextContent("6 distritos sin pastor (Norte, Sur, Este y 3 más)");
    expect(container).not.toHaveTextContent("Oeste");
  });
});
