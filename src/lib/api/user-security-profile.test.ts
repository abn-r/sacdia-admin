import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockApiRequestFromClient } = vi.hoisted(() => ({
  mockApiRequestFromClient: vi.fn(),
}));

vi.mock("@/lib/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...original, apiRequestFromClient: mockApiRequestFromClient };
});

import {
  getAdminUserMfaStatusFromClient,
  resetAdminUserMfaFromClient,
  revokeAllAdminUserSessionsFromClient,
  setAdminUserPasswordFromClient,
} from "@/lib/api/admin-users";
import {
  getUserHealthFromClient,
  listHealthCatalogsFromClient,
  saveUserAllergiesFromClient,
  saveUserDiseasesFromClient,
  saveUserMedicinesFromClient,
  updateUserProfileFromClient,
} from "@/lib/api/user-profile";

const ID = "6f1d7b0e-6c1e-4d5a-9f55-0a3f1c2b7e11";

beforeEach(() => mockApiRequestFromClient.mockReset());

describe("account security calls", () => {
  it("posts the new password as { newPassword }", async () => {
    mockApiRequestFromClient.mockResolvedValueOnce({ status: "success" });
    await setAdminUserPasswordFromClient(ID, "Orion-Club-2026!");
    expect(mockApiRequestFromClient).toHaveBeenCalledWith(`/admin/users/${ID}/password`, {
      method: "POST",
      body: { newPassword: "Orion-Club-2026!" },
    });
  });

  it("reads the two-step status from mfaEnabled", async () => {
    mockApiRequestFromClient.mockResolvedValueOnce({ status: "success", data: { userId: ID, mfaEnabled: true } });
    expect(await getAdminUserMfaStatusFromClient(ID)).toBe(true);
    mockApiRequestFromClient.mockResolvedValueOnce({ status: "success", data: { mfaEnabled: false } });
    expect(await getAdminUserMfaStatusFromClient(ID)).toBe(false);
    expect(mockApiRequestFromClient).toHaveBeenCalledWith(`/admin/users/${ID}/mfa/status`);
  });

  it("resets two-step with DELETE /mfa", async () => {
    mockApiRequestFromClient.mockResolvedValueOnce({ status: "success" });
    await resetAdminUserMfaFromClient(ID);
    expect(mockApiRequestFromClient).toHaveBeenCalledWith(`/admin/users/${ID}/mfa`, { method: "DELETE" });
  });

  it("closes every session with DELETE /sessions and returns the count", async () => {
    mockApiRequestFromClient.mockResolvedValueOnce({ status: "success", data: { revokedCount: 3 } });
    expect(await revokeAllAdminUserSessionsFromClient(ID)).toBe(3);
    expect(mockApiRequestFromClient).toHaveBeenCalledWith(`/admin/users/${ID}/sessions`, { method: "DELETE" });
  });
});

describe("profile and health calls", () => {
  it("patches the profile with the given fields only", async () => {
    mockApiRequestFromClient.mockResolvedValueOnce({});
    await updateUserProfileFromClient(ID, { blood: "O_POSITIVE" });
    expect(mockApiRequestFromClient).toHaveBeenCalledWith(`/users/${ID}`, {
      method: "PATCH",
      body: { blood: "O_POSITIVE" },
    });
  });

  it("puts each set in its own endpoint with the entries shape", async () => {
    mockApiRequestFromClient.mockResolvedValue({});
    await saveUserAllergiesFromClient(ID, { allergies: [{ id: 1, severity: "alta" }] });
    await saveUserDiseasesFromClient(ID, { diseases: [{ id: 2, since_year: 2015 }] });
    await saveUserMedicinesFromClient(ID, { medicines: [{ id: 3, dose: "5 mg" }] });
    const calls = mockApiRequestFromClient.mock.calls;
    expect(calls[0]).toEqual([`/users/${ID}/allergies`, { method: "PUT", body: { allergies: [{ id: 1, severity: "alta" }] } }]);
    expect(calls[1]).toEqual([`/users/${ID}/diseases`, { method: "PUT", body: { diseases: [{ id: 2, since_year: 2015 }] } }]);
    expect(calls[2]).toEqual([`/users/${ID}/medicines`, { method: "PUT", body: { medicines: [{ id: 3, dose: "5 mg" }] } }]);
  });

  it("reads the stored sets with their severity, year and dose", async () => {
    mockApiRequestFromClient
      .mockResolvedValueOnce({ status: "success", data: [{ allergy_id: 1, name: "Polen", severity: "alta" }] })
      .mockResolvedValueOnce({ status: "success", data: [{ disease_id: 2, name: "Asma", since_year: 2015 }, { disease_id: 5, name: "X", since_year: null }] })
      .mockResolvedValueOnce({ status: "success", data: [{ medicine_id: 3, name: "Ibuprofeno", dose: "5 mg" }, { medicine_id: 7, name: "Jarabe", other_text: "Jarabe", dose: null }] });
    expect(await getUserHealthFromClient(ID)).toEqual({
      allergies: [{ allergy_id: 1, severity: "alta", other_text: null }],
      diseases: [{ disease_id: 2, since_year: 2015 }, { disease_id: 5, since_year: null }],
      medicines: [
        { medicine_id: 3, dose: "5 mg", other_text: null },
        { medicine_id: 7, dose: null, other_text: "Jarabe" },
      ],
    });
  });

  it("lists the catalogs from the public endpoints, array or wrapped", async () => {
    mockApiRequestFromClient
      .mockResolvedValueOnce([{ allergy_id: 1, name: "Polen", description: null }])
      .mockResolvedValueOnce({ data: [{ disease_id: 2, name: "Asma" }] })
      .mockResolvedValueOnce([{ medicine_id: 3, name: " " }, { medicine_id: 4, name: "Ibuprofeno" }]);
    expect(await listHealthCatalogsFromClient()).toEqual({
      allergies: [{ id: 1, name: "Polen" }],
      diseases: [{ id: 2, name: "Asma" }],
      medicines: [{ id: 4, name: "Ibuprofeno" }],
    });
  });
});
