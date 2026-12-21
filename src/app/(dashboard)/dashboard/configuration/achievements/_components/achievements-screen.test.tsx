import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "@/../messages/es.json";
import type { AchievementRow, CategoryRow } from "@/lib/achievements/admin-list";

const mockSetActive = vi.hoisted(() => vi.fn());
const mockRetro = vi.hoisted(() => vi.fn());
const mockRefresh = vi.hoisted(() => vi.fn());
const mockToast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("sonner", () => ({ toast: mockToast }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: mockRefresh }),
}));
vi.mock("@/lib/achievements/actions", async (orig) => ({
  ...(await orig<typeof import("@/lib/achievements/actions")>()),
  setAchievementActiveAction: (...args: unknown[]) => mockSetActive(...args),
  retroactiveAchievementAction: (...args: unknown[]) => mockRetro(...args),
}));

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

import { AchievementsScreen } from "./achievements-screen";

const CATEGORIES: CategoryRow[] = [
  { id: 1, name: "Progresión", description: "Clases", icon: "graduation-cap", order: 1, active: true },
  { id: 3, name: "Asistencia", description: "Actividades", icon: "calendar-check", order: 3, active: true },
];

function row(overrides: Partial<AchievementRow>): AchievementRow {
  return {
    id: 1,
    name: "Primer Paso",
    description: "Inscríbete en tu primera clase.",
    type: "THRESHOLD",
    tier: "BRONZE",
    points: 10,
    secret: false,
    active: true,
    categoryId: 1,
    prerequisiteId: null,
    prerequisiteName: null,
    criteria: { event: "class.started", operator: "gte", target: 1 },
    badgeImageUrl: null,
    earnedCount: 318,
    inProgressCount: 0,
    scope: "GLOBAL",
    repeatable: false,
    maxRepeats: null,
    ...overrides,
  };
}

const ROWS: AchievementRow[] = [
  row({}),
  row({
    id: 2,
    name: "Aventurero Avanzado",
    categoryId: 1,
    tier: "SILVER",
    points: 40,
    prerequisiteId: 1,
    prerequisiteName: "Primer Paso",
    criteria: { event: "class.completed", operator: "gte", target: 3, filters: { club_type_id: 1 } },
    earnedCount: 38,
    inProgressCount: 52,
  }),
  row({
    id: 3,
    name: "Constancia de invierno",
    categoryId: 3,
    active: false,
    criteria: { event: "activity.attended", operator: "gte", target: 6 },
    earnedCount: 0,
  }),
];

function renderScreen(canManage = true) {
  return render(
    <NextIntlClientProvider locale="es" messages={messages} timeZone="America/Mexico_City">
      <AchievementsScreen rows={ROWS} categories={CATEGORIES} canManage={canManage} />
    </NextIntlClientProvider>,
  );
}

describe("AchievementsScreen", () => {
  beforeEach(() => {
    mockSetActive.mockReset().mockResolvedValue({ ok: true });
    mockRefresh.mockReset();
    mockRetro.mockReset().mockResolvedValue({ ok: true, usersQueued: 5 });
    mockToast.success.mockReset();
    mockToast.error.mockReset();
  });
  afterEach(() => cleanup());

  it("shows the ones that are on with the rule in words and the counts per tab", () => {
    renderScreen();

    expect(screen.getByRole("tab", { name: /Prendidos\s*2/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Apagados\s*1/ })).toBeInTheDocument();
    expect(screen.getByText(/Inscribirse en 1 clase/)).toBeInTheDocument();
    expect(screen.getByText(/Completar 3 investiduras de Aventureros/)).toBeInTheDocument();
    expect(screen.queryByText("Constancia de invierno")).not.toBeInTheDocument();
  });

  it("switches to the ones that are off", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByRole("tab", { name: /Apagados/ }));

    expect(screen.getByText("Constancia de invierno")).toBeInTheDocument();
    expect(screen.queryByText("Primer Paso")).not.toBeInTheDocument();
  });

  it("warns about the achievements that ask for this one before turning it off", async () => {
    const user = userEvent.setup();
    renderScreen();

    await user.click(screen.getByText("Primer Paso"));
    const sheet = await screen.findByRole("dialog");
    await user.click(within(sheet).getByRole("button", { name: "Apagar" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText(/«Aventurero Avanzado»/)).toBeInTheDocument();
    expect(mockSetActive).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Apagar" }));
    await waitFor(() => expect(mockSetActive).toHaveBeenCalledWith(1, false));
  });

  it("hides the manage buttons without the capability", async () => {
    const user = userEvent.setup();
    renderScreen(false);

    expect(screen.queryByRole("link", { name: "Nuevo logro" })).not.toBeInTheDocument();
    await user.click(screen.getByText("Primer Paso"));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).queryByRole("button", { name: "Apagar" })).not.toBeInTheDocument();
  });

  describe("retroactive review", () => {
    const BUTTON = { name: "Revisar quién ya lo cumple" };

    it("shows the button for an active achievement when the user can manage", async () => {
      const user = userEvent.setup();
      renderScreen();
      await user.click(screen.getByText("Primer Paso"));
      expect(within(await screen.findByRole("dialog")).getByRole("button", BUTTON)).toBeInTheDocument();
    });

    it("hides it without the capability", async () => {
      const user = userEvent.setup();
      renderScreen(false);
      await user.click(screen.getByText("Primer Paso"));
      expect(within(await screen.findByRole("dialog")).queryByRole("button", BUTTON)).not.toBeInTheDocument();
    });

    it("hides it for an inactive achievement", async () => {
      const user = userEvent.setup();
      renderScreen();
      await user.click(screen.getByRole("tab", { name: /Apagados/ }));
      await user.click(screen.getByText("Constancia de invierno"));
      expect(within(await screen.findByRole("dialog")).queryByRole("button", BUTTON)).not.toBeInTheDocument();
    });

    it("asks first, then runs the review and toasts the count", async () => {
      const user = userEvent.setup();
      renderScreen();
      await user.click(screen.getByText("Primer Paso"));
      await user.click(within(await screen.findByRole("dialog")).getByRole("button", BUTTON));

      const confirm = await screen.findByRole("alertdialog");
      expect(mockRetro).not.toHaveBeenCalled();
      await user.click(within(confirm).getByRole("button", { name: "Revisar" }));

      await waitFor(() => expect(mockRetro).toHaveBeenCalledWith(1));
      await waitFor(() =>
        expect(mockToast.success).toHaveBeenCalledWith(expect.stringContaining("Revisando a 5 miembros")),
      );
    });

    it("toasts the error the action returns", async () => {
      mockRetro.mockResolvedValue({ error: "sin cola" });
      const user = userEvent.setup();
      renderScreen();
      await user.click(screen.getByText("Primer Paso"));
      await user.click(within(await screen.findByRole("dialog")).getByRole("button", BUTTON));
      await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Revisar" }));
      await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith("sin cola"));
    });
  });
});
