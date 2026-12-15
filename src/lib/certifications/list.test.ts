import { describe, expect, it } from "vitest";
import { normalizeCertificationListPage } from "@/lib/certifications/list";

describe("normalizeCertificationListPage", () => {
  it("reads items, the published version and the total from meta", () => {
    const page = normalizeCertificationListPage({
      status: "success",
      data: [
        {
          certification_id: 1,
          name: "Capacitación básica",
          modules_count: 8,
          requirements_count: 19,
          version: { version_id: 3, version_number: 1, min_duration_months: 12, max_duration_months: 24, published_at: null },
          active: true,
        },
        { certification_id: 2, name: "Liderazgo", modules_count: 0, version: null, active: false },
      ],
      meta: { page: 1, limit: 20, total: 37, totalPages: 2 },
    });
    expect(page.total).toBe(37);
    expect(page.items[0]).toMatchObject({ modules_count: 8, requirements_count: 19, version: { version_number: 1 }, active: true });
    expect(page.items[1]).toMatchObject({ modules_count: 0, requirements_count: 0, version: null, active: false, description: null });
  });

  it("falls back to the item count when there is no meta", () => {
    expect(normalizeCertificationListPage([{ certification_id: 1, name: "A" }]).total).toBe(1);
  });
});
