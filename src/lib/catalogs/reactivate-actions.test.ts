import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  can: vi.fn(() => true),
  updateCountry: vi.fn(),
  createCountry: vi.fn(),
  deleteCountry: vi.fn(),
  updateClubIdeal: vi.fn(),
  createClubIdeal: vi.fn(),
  updateClubType: vi.fn(),
  createClubType: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn(async () => ({})) }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canCapability: mocks.can }));
vi.mock("@/lib/catalogs/action-messages", () => ({
  catalogActionText: vi.fn(async (_entity: string, key: string) => key),
  catalogValidationText: vi.fn(async (key: string) => key),
}));
vi.mock("@/lib/api/admin-countries", () => ({
  createAdminCountry: mocks.createCountry,
  updateAdminCountry: mocks.updateCountry,
  deleteAdminCountry: mocks.deleteCountry,
}));
vi.mock("@/lib/api/admin-club-ideals", () => ({
  createAdminClubIdeal: mocks.createClubIdeal,
  updateAdminClubIdeal: mocks.updateClubIdeal,
  deleteAdminClubIdeal: vi.fn(),
}));
vi.mock("@/lib/api/admin-club-types", () => ({
  createAdminClubType: mocks.createClubType,
  updateAdminClubType: mocks.updateClubType,
  deleteAdminClubType: vi.fn(),
}));

import { ApiError } from "@/lib/api/client";
import {
  createCountryAction,
  deleteCountryAction,
  reactivateCountryAction,
  updateCountryAction,
} from "@/lib/catalogs/countries/actions";
import { createClubIdealAction, updateClubIdealAction } from "@/lib/catalogs/club-ideals/actions";
import { updateClubTypeAction } from "@/lib/catalogs/club-types/actions";

function form(entries: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) fd.set(key, value);
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.can.mockReturnValue(true);
});

describe("reactivateCountryAction", () => {
  it("PATCHes { active: true } and revalidates the list", async () => {
    mocks.updateCountry.mockResolvedValue({});
    expect(await reactivateCountryAction(3)).toEqual({ ok: true });
    expect(mocks.updateCountry).toHaveBeenCalledWith(3, { active: true });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard/catalogs/countries");
  });

  it("checks the delete capability and never calls the API without it", async () => {
    mocks.can.mockReturnValue(false);
    const result = await reactivateCountryAction(3);
    expect(result.error).toBeTruthy();
    expect(mocks.can).toHaveBeenCalledWith(expect.anything(), "catalogs-countries", "delete");
    expect(mocks.updateCountry).not.toHaveBeenCalled();
  });
});

describe("deleteCountryAction (deactivate)", () => {
  it("returns the in-use conflict with its count so the list can show the blocked dialog", async () => {
    mocks.deleteCountry.mockRejectedValue(
      new ApiError("in use", 409, { code: "ADMIN_COUNTRY_IN_USE", data: { id: 3, count: 5 } }),
    );
    const result = await deleteCountryAction(3);
    expect(result.error).toBeTruthy();
    expect(result.conflict).toMatchObject({ code: "ADMIN_COUNTRY_IN_USE", count: 5 });
  });
});

describe("create and update payloads", () => {
  it("never sends active on update and sends the loaded translations of a country", async () => {
    mocks.updateCountry.mockResolvedValue({});
    await updateCountryAction(
      {},
      form({
        country_id: "3",
        name: "México",
        abbreviation: "MX",
        active: "true",
        translations_loaded: "1",
        translation_en_name: "Mexico",
      }),
    );
    const body = mocks.updateCountry.mock.calls[0]![1];
    expect(body).not.toHaveProperty("active");
    expect(body.translations).toEqual([{ locale: "en", name: "Mexico" }]);
  });

  it("leaves the stored translations alone when the form never loaded them", async () => {
    mocks.updateCountry.mockResolvedValue({});
    await updateCountryAction({}, form({ country_id: "3", name: "México", abbreviation: "MX" }));
    expect(mocks.updateCountry.mock.calls[0]![1]).not.toHaveProperty("translations");
  });

  it("sends [] only for a loaded form that was emptied on purpose", async () => {
    mocks.updateCountry.mockResolvedValue({});
    await updateCountryAction(
      {},
      form({ country_id: "3", name: "México", abbreviation: "MX", translations_loaded: "1" }),
    );
    expect(mocks.updateCountry.mock.calls[0]![1].translations).toEqual([]);
  });

  it("omits active and empty translations on create", async () => {
    mocks.createCountry.mockResolvedValue({});
    await createCountryAction({}, form({ name: "Chile", abbreviation: "CL", active: "true" }));
    const body = mocks.createCountry.mock.calls[0]![0];
    expect(body).not.toHaveProperty("active");
    expect(body).not.toHaveProperty("translations");
  });

  it("carries name and ideal per language for club ideals", async () => {
    mocks.updateClubIdeal.mockResolvedValue({});
    await updateClubIdealAction(
      {},
      form({
        club_ideal_id: "4",
        name: "Servicio",
        ideal: "Servimos",
        ideal_order: "2",
        translations_loaded: "1",
        translation_en_name: "Service",
        translation_en_ideal: "We serve",
      }),
    );
    const body = mocks.updateClubIdeal.mock.calls[0]![1];
    expect(body).not.toHaveProperty("active");
    expect(body.translations).toEqual([{ locale: "en", name: "Service", ideal: "We serve" }]);
  });

  it("club ideals create without active and club types update without it", async () => {
    mocks.createClubIdeal.mockResolvedValue({});
    mocks.updateClubType.mockResolvedValue({});
    await createClubIdealAction({}, form({ name: "Fe", ideal_order: "1", club_type_id: "2" }));
    expect(mocks.createClubIdeal.mock.calls[0]![0]).not.toHaveProperty("active");
    await updateClubTypeAction({}, form({ club_type_id: "1", name: "Aventureros", active: "true" }));
    expect(mocks.updateClubType.mock.calls[0]![1]).not.toHaveProperty("active");
  });
});
