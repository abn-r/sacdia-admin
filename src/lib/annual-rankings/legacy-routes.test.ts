import { beforeEach, describe, expect, it, vi } from "vitest";

const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

import BreakdownRedirect from "@/app/(dashboard)/dashboard/annual-folders/rankings/[sectionId]/breakdown/page";
import RankingConfigRedirect from "@/app/(dashboard)/dashboard/annual-folders/ranking-config/page";
import CategoriesRedirect from "@/app/(dashboard)/dashboard/annual-folders/categories/page";
import SectionRankingsRedirect from "@/app/(dashboard)/dashboard/section-rankings/page";
import SectionMembersRedirect from "@/app/(dashboard)/dashboard/section-rankings/[sectionId]/members/page";

async function target(run: () => unknown): Promise<string> {
  try {
    await run();
  } catch (error) {
    const message = (error as Error).message;
    if (message.startsWith("REDIRECT:")) return message.slice("REDIRECT:".length);
    throw error;
  }
  throw new Error("no redirect");
}

const params = <T,>(value: T) => Promise.resolve(value);

describe("old «ranking» routes redirect into «Progreso anual»", () => {
  beforeEach(() => {
    redirect.mockClear();
  });

  it("breakdown → club page, keeping year_id", async () => {
    expect(
      await target(() => BreakdownRedirect({ params: params({ sectionId: "7" }), searchParams: params({ year_id: "2026" }) })),
    ).toBe("/dashboard/annual-folders/rankings/7?year_id=2026");
  });

  it("ranking-config → Configuración tab, keeping the query", async () => {
    expect(
      await target(() => RankingConfigRedirect({ searchParams: params({ club_type_id: "2", tab: "budgets" }) })),
    ).toBe("/dashboard/annual-folders/rankings?club_type_id=2&tab=config");
  });

  it("categories → Configuración tab", async () => {
    expect(await target(() => CategoriesRedirect())).toBe("/dashboard/annual-folders/rankings?tab=config");
  });

  it("section-rankings → Secciones tab, dropping club_id", async () => {
    expect(
      await target(() =>
        SectionRankingsRedirect({ searchParams: params({ club_id: "9", year_id: "2026", local_field_id: "3" }) }),
      ),
    ).toBe("/dashboard/annual-folders/rankings?tab=sections&year_id=2026&local_field_id=3");
  });

  it("section members → Secciones tab", async () => {
    expect(await target(() => SectionMembersRedirect())).toBe("/dashboard/annual-folders/rankings?tab=sections");
  });
});
