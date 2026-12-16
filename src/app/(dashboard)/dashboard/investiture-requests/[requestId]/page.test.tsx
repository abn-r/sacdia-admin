import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "../../../../../../messages/es.json";
import { ApiError } from "@/lib/api/client";

const notFoundMock = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("next/navigation", () => ({ notFound: () => notFoundMock() }));

vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn(async () => ({ id: "me", name: "Mateo", paternal_last_name: "Herrera", email: "m@x.test" })) }));
vi.mock("@/lib/auth/screen-catalog", () => ({ canViewScreen: () => true }));
vi.mock("@/components/investiture-requests/viewer-kind", () => ({
  viewerKindOf: () => "pastor",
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

const getRequestMock = vi.fn();
vi.mock("@/lib/api/investiture-requests", () => ({
  getInvestitureRequest: (...args: unknown[]) => getRequestMock(...args),
}));

vi.mock("@/components/investiture-requests/request-detail-client-page", () => ({
  RequestDetailClientPage: () => null,
}));

import InvestitureRequestDetailRoute from "./page";

type Element = { props: Record<string, unknown>; type: unknown };

describe("InvestitureRequestDetailRoute", () => {
  beforeEach(() => {
    notFoundMock.mockClear();
    getRequestMock.mockReset().mockResolvedValue({
      request_id: "r1",
      ecclesiastical_year_id: 7,
      people: [],
    });
  });

  it("loads the request and tells the page who is looking", async () => {
    const element = (await InvestitureRequestDetailRoute({
      params: Promise.resolve({ requestId: "r1" }),
    })) as unknown as Element;

    expect(getRequestMock).toHaveBeenCalledWith("r1");
    expect((element.props.request as { request_id: string }).request_id).toBe("r1");
    expect(element.props.viewer).toBe("pastor");
    expect(element.props.viewerId).toBe("me");
    expect(element.props.viewerName).toBe("Mateo Herrera");
    expect(element.props.canReadWindow).toBe(true);
    expect(typeof element.props.nowIso).toBe("string");
  });

  it("returns notFound for a 404", async () => {
    getRequestMock.mockRejectedValue(new ApiError("nope", 404, {}));

    await expect(
      InvestitureRequestDetailRoute({ params: Promise.resolve({ requestId: "r1" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("renders the forbidden state (not the red banner) for a 403", async () => {
    getRequestMock.mockRejectedValue(new ApiError("Forbidden", 403, {}));

    const element = (await InvestitureRequestDetailRoute({
      params: Promise.resolve({ requestId: "r1" }),
    })) as unknown as { props: { children: Array<{ props: Record<string, unknown> }> } };

    const banner = element.props.children[1];
    expect(banner.props.kind).toBe("forbidden");
  });
});
