import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import messages from "../../../../messages/es.json";

const mocks = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));

import { useSaveFeedback } from "./use-save-feedback";

type State = { ok?: boolean; error?: string };

function Probe({
  state,
  mode = "create",
  slug,
  onSuccess,
}: {
  state: State;
  mode?: "create" | "edit";
  slug: string;
  onSuccess: () => void;
}) {
  useSaveFeedback({ state, mode, slug, singular: "registro", onSuccess });
  return null;
}

const wrap = (node: React.ReactElement) => (
  <NextIntlClientProvider locale="es" messages={messages}>
    {node}
  </NextIntlClientProvider>
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useSaveFeedback", () => {
  it("toasts once per result even when the parent re-renders with a new callback", () => {
    const first = vi.fn();
    const ok = { ok: true };
    const view = render(wrap(<Probe state={{}} slug="districts" onSuccess={first} />));
    view.rerender(wrap(<Probe state={ok} slug="districts" onSuccess={first} />));
    const second = vi.fn();
    view.rerender(wrap(<Probe state={ok} slug="districts" onSuccess={second} />));

    expect(mocks.success).toHaveBeenCalledTimes(1);
    expect(mocks.success).toHaveBeenCalledWith("Distrito creado");
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });

  it("words the toast with the entity and its gender", () => {
    const view = render(wrap(<Probe state={{}} slug="churches" onSuccess={vi.fn()} />));
    view.rerender(wrap(<Probe state={{ ok: true }} mode="edit" slug="churches" onSuccess={vi.fn()} />));
    expect(mocks.success).toHaveBeenCalledWith("Iglesia actualizada");
  });

  it("shows a server error once", () => {
    const failed = { error: "boom" };
    const view = render(wrap(<Probe state={{}} slug="unions" onSuccess={vi.fn()} />));
    view.rerender(wrap(<Probe state={failed} slug="unions" onSuccess={vi.fn()} />));
    view.rerender(wrap(<Probe state={failed} slug="unions" onSuccess={vi.fn()} />));
    expect(mocks.error).toHaveBeenCalledTimes(1);
  });
});
