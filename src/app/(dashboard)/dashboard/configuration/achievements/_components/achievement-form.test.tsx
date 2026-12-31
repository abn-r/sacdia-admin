import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import messages from "@/../messages/es.json";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard/configuration/achievements/1/9/edit",
}));

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
if (!Element.prototype.hasPointerCapture) Element.prototype.hasPointerCapture = () => false;
if (!Element.prototype.releasePointerCapture) Element.prototype.releasePointerCapture = () => {};

import { AchievementForm } from "./achievement-form";

const baseAchievement = {
  achievement_id: 9,
  name: "Primer Paso",
  description: "Inscríbete en tu primera clase.",
  category_id: 1,
  tier: "BRONZE",
  points: 10,
  type: "THRESHOLD",
  criteria: { event: "class.started", operator: "gte", target: 1 },
};

async function renderOnSecondStep(achievement: Record<string, unknown>) {
  const user = userEvent.setup();
  const view = render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <AchievementForm
        mode="edit"
        achievement={achievement}
        achievementId={9}
        categories={[{ id: 1, name: "Progresión" }]}
        allAchievements={[
          { id: 9, name: "Primer Paso" },
          { id: 12, name: "Segundo Paso" },
        ]}
        events={["class.started"]}
        formAction={vi.fn(async () => ({}) as never)}
        actionState={{} as never}
      />
    </NextIntlClientProvider>,
  );
  await user.click(screen.getByRole("button", { name: "Siguiente" }));
  return view;
}

describe("AchievementForm prerequisite", () => {
  afterEach(() => cleanup());

  it("shows «Nada antes» and posts an empty value when there is no prerequisite", async () => {
    const { container } = await renderOnSecondStep(baseAchievement);

    expect(await screen.findByRole("combobox", { name: "Antes hay que tener" })).toHaveTextContent("Nada antes");
    expect(container.querySelector<HTMLInputElement>('input[name="prerequisite_id"]')?.value).toBe("");
  });

  it("keeps a stored prerequisite instead of resetting it to «Nada antes»", async () => {
    const { container } = await renderOnSecondStep({ ...baseAchievement, prerequisite_id: 12 });

    expect(await screen.findByRole("combobox", { name: "Antes hay que tener" })).toHaveTextContent("Segundo Paso");
    expect(container.querySelector<HTMLInputElement>('input[name="prerequisite_id"]')?.value).toBe("12");
  });
});

describe("AchievementForm compound streak", () => {
  afterEach(() => cleanup());

  it("shows a streak condition as weeks in a row and saves it unchanged", async () => {
    const criteria = {
      logic: "AND",
      conditions: [
        { event: "class.started", operator: "gte", target: 2 },
        { event: "class.started", operator: "streak", target: 16, streak_unit: "week" },
      ],
    };
    const { container } = await renderOnSecondStep({ ...baseAchievement, type: "COMPOUND", criteria });

    expect(screen.getByText("semanas seguidas")).toBeInTheDocument();
    expect(JSON.parse(container.querySelector<HTMLInputElement>('input[name="criteria"]')!.value)).toEqual(criteria);
  });
});

describe("AchievementForm description", () => {
  afterEach(() => cleanup());

  it("asks for the description on the step that holds it, before the server does", async () => {
    await renderOnSecondStep({ ...baseAchievement, description: "" });

    expect(screen.getByText("Escribe una descripción")).toBeInTheDocument();
    expect(screen.getByLabelText(/Descripción/)).toHaveAttribute("aria-invalid", "true");
  });
});
