import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "../../../../../messages/es.json";
import { ApiError } from "@/lib/api/client";

const userMock = { id: "me" };
vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn(async () => userMock) }));

const canViewMock = vi.fn();
vi.mock("@/lib/auth/screen-catalog", () => ({
  canViewScreen: (...args: unknown[]) => canViewMock(...args),
}));

const superAdminMock = vi.fn();
vi.mock("@/lib/auth/roles", () => ({ isSuperAdminUser: () => superAdminMock() }));

const listFieldsMock = vi.fn();
vi.mock("@/lib/auth/territory-scope", () => ({
  listLocalFieldsForTerritory: () => listFieldsMock(),
}));

vi.mock("@/components/investiture-requests/viewer-kind", () => ({
  viewerKindOf: () => "field",
  viewerIdOf: () => "me",
}));

vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) => (key: string) => {
    const path = `${namespace}.${key}`.split(".");
    let node: unknown = messages;
    for (const part of path) node = (node as Record<string, unknown>)?.[part];
    return typeof node === "string" ? node : path.join(".");
  },
}));

const getActiveYearMock = vi.fn();
const listYearsMock = vi.fn();
vi.mock("@/lib/api/catalogs", () => ({
  getActiveEcclesiasticalYearId: () => getActiveYearMock(),
  listEcclesiasticalYears: () => listYearsMock(),
}));

const listRequestsMock = vi.fn();
vi.mock("@/lib/api/investiture-requests", () => ({
  listInvestitureRequestsForAuthorizer: (...args: unknown[]) => listRequestsMock(...args),
}));

vi.mock("@/components/investiture-requests/requests-list-client-page", () => ({
  RequestsListClientPage: () => null,
}));

import InvestitureRequestsPage from "./page";

type ElementProps = {
  props: {
    requests: unknown[];
    yearId: number | null;
    loadError: { status: number | null; message: string } | null;
    viewer: string;
    canViewRequests: boolean;
    canReadWindow: boolean;
    fields: Array<{ id: number; name: string }>;
    localFieldId: number | null;
  };
};

describe("InvestitureRequestsPage", () => {
  beforeEach(() => {
    getActiveYearMock.mockReset().mockResolvedValue(7);
    listYearsMock.mockReset().mockResolvedValue([]);
    listRequestsMock.mockReset().mockResolvedValue([{ request_id: "r1" }]);
    canViewMock.mockReset().mockReturnValue(true);
    superAdminMock.mockReset().mockReturnValue(false);
    listFieldsMock.mockReset().mockResolvedValue([]);
  });

  it("loads the active year by default", async () => {
    const element = (await InvestitureRequestsPage({
      searchParams: Promise.resolve({}),
    })) as unknown as ElementProps;

    expect(listRequestsMock).toHaveBeenCalledWith(7, { includeResolved: true });
    expect(element.props.yearId).toBe(7);
    expect(element.props.requests).toHaveLength(1);
    expect(element.props.loadError).toBeNull();
  });

  it("honours ?year= over the active year", async () => {
    await InvestitureRequestsPage({ searchParams: Promise.resolve({ year: "3" }) });

    expect(listRequestsMock).toHaveBeenCalledWith(3, { includeResolved: true });
    expect(getActiveYearMock).not.toHaveBeenCalled();
  });

  it("hands a 403 (admin / super-admin) to the page as a forbidden load error", async () => {
    listRequestsMock.mockRejectedValue(new ApiError("Forbidden", 403, {}));

    const element = (await InvestitureRequestsPage({
      searchParams: Promise.resolve({}),
    })) as unknown as ElementProps;

    expect(element.props.requests).toEqual([]);
    expect(element.props.loadError?.status).toBe(403);
    expect(element.props.loadError?.message).toBe(messages.investiture_requests.errors.forbidden);
  });
});

describe("InvestitureRequestsPage access and filters", () => {
  beforeEach(() => {
    getActiveYearMock.mockReset().mockResolvedValue(7);
    listYearsMock.mockReset().mockResolvedValue([]);
    listRequestsMock.mockReset().mockResolvedValue([]);
    canViewMock.mockReset().mockReturnValue(true);
    superAdminMock.mockReset().mockReturnValue(false);
    listFieldsMock.mockReset().mockResolvedValue([{ local_field_id: 4, name: "Campo Norte" }]);
  });

  it("does not read the list for a role that cannot open it, and says so to the page", async () => {
    canViewMock.mockImplementation((_user: unknown, screen: string) => screen === "investiture-settings");

    const element = (await InvestitureRequestsPage({
      searchParams: Promise.resolve({}),
    })) as unknown as ElementProps;

    expect(listRequestsMock).not.toHaveBeenCalled();
    expect(element.props.canViewRequests).toBe(false);
    expect(element.props.canReadWindow).toBe(true);
    expect(element.props.viewer).toBe("field");
  });

  it("gives the super-admin the Campo filter and passes ?local_field_id= to the API", async () => {
    superAdminMock.mockReturnValue(true);

    const element = (await InvestitureRequestsPage({
      searchParams: Promise.resolve({ local_field_id: "4" }),
    })) as unknown as ElementProps;

    expect(listRequestsMock).toHaveBeenCalledWith(7, { includeResolved: true, localFieldId: 4 });
    expect(element.props.fields).toEqual([{ id: 4, name: "Campo Norte" }]);
    expect(element.props.localFieldId).toBe(4);
  });

  it("does not list Fields for anyone else", async () => {
    const element = (await InvestitureRequestsPage({
      searchParams: Promise.resolve({}),
    })) as unknown as ElementProps;

    expect(listFieldsMock).not.toHaveBeenCalled();
    expect(element.props.fields).toEqual([]);
  });
});
