import { beforeEach, describe, expect, it, vi } from "vitest";

const { apiRequest } = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiRequest }));

import {
  getCertificationRequirementStats,
  listCertificationEnrollments,
  withdrawUserFromCertification,
} from "@/lib/api/certifications";

beforeEach(() => {
  apiRequest.mockReset();
});

describe("listCertificationEnrollments", () => {
  it("asks for the whole scope in one page by default", async () => {
    apiRequest.mockResolvedValue({ status: "success", data: { items: [], total: 0, page: 1, limit: 500 } });
    const page = await listCertificationEnrollments(3);
    expect(apiRequest).toHaveBeenCalledWith("/certifications/certifications/3/enrollments", {
      params: { page: 1, limit: 500 },
    });
    expect(page).toMatchObject({ items: [], total: 0, limit: 500 });
  });

  it("sends the trimmed search, the field and the situation; caps the limit at 500", async () => {
    apiRequest.mockResolvedValue({ data: { items: [] } });
    await listCertificationEnrollments(3, {
      search: "  orión ",
      localFieldId: 7,
      situation: "revision",
      status: "IN_PROGRESS",
      limit: 2000,
    });
    expect(apiRequest).toHaveBeenCalledWith("/certifications/certifications/3/enrollments", {
      params: { page: 1, limit: 500, search: "orión", local_field_id: 7, situation: "revision", status: "IN_PROGRESS" },
    });
  });

  it("leaves out an empty search and a missing field", async () => {
    apiRequest.mockResolvedValue({ data: { items: [] } });
    await listCertificationEnrollments(3, { search: "   ", localFieldId: null });
    expect(apiRequest.mock.calls[0][1]).toEqual({ params: { page: 1, limit: 500 } });
  });

  it("lets a failure reach the caller (never an empty list)", async () => {
    apiRequest.mockRejectedValue(new Error("404"));
    await expect(listCertificationEnrollments(3)).rejects.toThrow("404");
  });
});

describe("getCertificationRequirementStats", () => {
  it("reads B2 for a field", async () => {
    apiRequest.mockResolvedValue({ data: { version_id: 3, enrollments: 2, sections: [], modules: [{ module_id: 1, complete: 1 }] } });
    const stats = await getCertificationRequirementStats(3, { localFieldId: 7 });
    expect(apiRequest).toHaveBeenCalledWith("/certifications/certifications/3/enrollments/requirement-stats", {
      params: { local_field_id: 7 },
    });
    expect(stats).toEqual({ version_id: 3, enrollments: 2, sections: [], modules: [{ module_id: 1, complete: 1 }] });
  });
});

describe("withdrawUserFromCertification", () => {
  it("posts the trimmed reason to the withdraw endpoint", async () => {
    apiRequest.mockResolvedValue({ status: "success" });
    await withdrawUserFromCertification("u 1", 3, "  Se mudó de campo  ");
    expect(apiRequest).toHaveBeenCalledWith("/certifications/users/u%201/certifications/3/withdraw", {
      method: "POST",
      body: { reason: "Se mudó de campo" },
    });
  });
});
