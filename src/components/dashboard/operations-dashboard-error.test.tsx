import React from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import es from "../../../messages/es.json";
import { ApiError } from "@/lib/api/client";
import { toApiErrorInfo } from "@/lib/api/error-code";
import { OperationsDashboardError } from "@/components/dashboard/operations-dashboard-error";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(() => cleanup());

function renderError(error: ApiError) {
  return render(
    <NextIntlClientProvider locale="es" messages={es}>
      <OperationsDashboardError error={toApiErrorInfo(error)} />
    </NextIntlClientProvider>,
  );
}

const errors = es.dashboardHub.operations.errors;
const home = es.dashboardHub.home.error;

describe("OperationsDashboardError", () => {
  it("says the Inicio summary failed, why, and that the queues stay in the side menu", () => {
    renderError(new ApiError("Sin alcance", 403, { code: "GUARD_PERMISSION_DENIED" }));
    expect(screen.getByRole("heading", { name: home.title })).toBeInTheDocument();
    expect(screen.getByText(errors.forbiddenDescription)).toBeInTheDocument();
    expect(screen.getByText("Sin alcance")).toBeInTheDocument();
    expect(screen.getByText(home.note)).toBeInTheDocument();
  });

  it("shows how to get a scope, not an error, when the account has none yet", () => {
    renderError(
      new ApiError("Tu cuenta no tiene un territorio ni secciones asignadas.", 403, {
        code: "ADMIN_USER_SCOPE_MISSING",
      }),
    );
    expect(screen.getByText(errors.scopeMissingTitle)).toBeInTheDocument();
    expect(screen.getByText(errors.scopeMissingDescription)).toBeInTheDocument();
    expect(screen.queryByText(home.title)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("explains 404 and 429 in their own words", () => {
    renderError(new ApiError("Año no encontrado", 404, { code: "ADMIN_ECCLESIASTICAL_YEAR_NOT_FOUND" }));
    expect(screen.getByText(errors.notFoundDescription)).toBeInTheDocument();

    cleanup();

    renderError(new ApiError("Demasiadas solicitudes", 429, null));
    expect(screen.getByText(errors.rateLimitedDescription)).toBeInTheDocument();
  });

  it("sends a 401 to sign in", () => {
    renderError(new ApiError("No autorizado", 401, null));
    expect(screen.getByText(errors.authDescription)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: errors.goToLogin })).toHaveAttribute("href", "/login");
  });

  it("offers a retry on server and request errors", () => {
    renderError(new ApiError("Fallo interno", 500, null));
    expect(screen.getByText(errors.serverDescription)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: es.shared.errorBanner.retry })).toBeInTheDocument();

    cleanup();

    renderError(new ApiError("Periodo inválido", 400, null));
    expect(screen.getByText(errors.badRequestDescription)).toBeInTheDocument();
  });
});
