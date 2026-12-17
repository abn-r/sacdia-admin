import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "../../../../../messages/es.json";
import { ApiError } from "@/lib/api/client";

vi.mock("@/lib/auth/session", () => ({ requireAdminUser: vi.fn(async () => ({ id: "me" })) }));

vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) => {
    const lookup = (key: string) => {
      let node: unknown = messages;
      for (const part of `${namespace}.${key}`.split(".")) node = (node as Record<string, unknown>)?.[part];
      return typeof node === "string" ? node : `${namespace}.${key}`;
    };
    const t = (key: string, values?: Record<string, unknown>) =>
      values ? `${namespace}.${key}:${JSON.stringify(values)}` : lookup(key);
    t.rich = (key: string, values?: Record<string, unknown>) => `${namespace}.${key}:${JSON.stringify(Object.keys(values ?? {}))}`;
    return t;
  },
}));

const listMock = vi.fn();
const classesMock = vi.fn();
const fieldsMock = vi.fn();
vi.mock("@/lib/api/institutional-certificate-requests", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/institutional-certificate-requests")>()),
  listInstitutionalCertificateRequests: (...args: unknown[]) => listMock(...args),
}));
vi.mock("@/lib/api/classes", () => ({ listClasses: (...args: unknown[]) => classesMock(...args) }));
vi.mock("@/lib/auth/territory-scope", () => ({ listLocalFieldsForTerritory: () => fieldsMock() }));
vi.mock("@/components/shared/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/components/shared/error-state", () => ({ ErrorState: () => null }));
vi.mock("@/components/institutional-certificate-requests/institutional-certificate-request-list-page", () => ({
  InstitutionalCertificateRequestListPage: () => null,
}));

import InstitutionalCertificateRequestsPage from "./page";
import { pendingRequest } from "@/components/institutional-certificate-requests/institutional-request-fixtures";

type Child = ReactElement<Record<string, unknown>>;

async function render(params: Record<string, string> = {}) {
  const root = (await InstitutionalCertificateRequestsPage({ searchParams: Promise.resolve(params) })) as ReactElement<{
    children: ReactNode[];
  }>;
  const [header, body] = root.props.children as Child[];
  return { header: header as Child, body: body as Child };
}

const page = (counts = { PENDING_REVIEW: 5, APPROVED: 6, REJECTED: 3 }) => ({
  items: [pendingRequest],
  total: 1,
  page: 1,
  limit: 50,
  counts,
});

describe("Validación GM list route", () => {
  beforeEach(() => {
    listMock.mockReset().mockResolvedValue(page());
    classesMock.mockReset().mockResolvedValue({
      data: [
        { class_id: 8, name: "Guía Mayor", asset_code: "GM-01" },
        { class_id: 9, name: "Guía Mayor Avanzado", asset_code: "GM-02" },
        { class_id: 10, name: "Guía Mayor Instructor", asset_code: "GM-03" },
        { class_id: 1, name: "Amigo", asset_code: "CQ-01" },
      ],
    });
    fieldsMock.mockReset().mockResolvedValue([{ local_field_id: 2, name: "Campo Río Claro", union_id: 1 }]);
  });

  it("asks for the pending tab, oldest first, with no filters by default", async () => {
    const { body } = await render();
    expect(listMock).toHaveBeenCalledWith({ status: "PENDING_REVIEW", page: 1, limit: 50, sort: "oldest" });
    expect(body.props.tab).toBe("pending");
    expect(body.props.filters).toEqual({ q: "", classId: null, fieldId: null });
  });

  it("passes the tab, search, class, Field, order and page to the API", async () => {
    await render({ tab: "rejected", q: " orión ", class: "9", field: "2", sort: "new", page: "3" });
    expect(listMock).toHaveBeenCalledWith({
      status: "REJECTED",
      page: 3,
      limit: 50,
      sort: "newest",
      q: "orión",
      class_id: 9,
      local_field_id: 2,
    });
  });

  it("asks for every state in Todos and ignores an unknown tab", async () => {
    await render({ tab: "all" });
    expect(listMock).toHaveBeenCalledWith(expect.objectContaining({ status: "all" }));
    const { body } = await render({ tab: "nonsense" });
    expect(body.props.tab).toBe("pending");
  });

  it("offers only the two Guía Mayor classes the queue holds, and the Fields of the territory", async () => {
    const { body } = await render();
    expect(body.props.classOptions).toEqual([
      { id: 9, name: "Guía Mayor Avanzado" },
      { id: 10, name: "Guía Mayor Instructor" },
    ]);
    expect(body.props.fieldOptions).toEqual([{ id: 2, name: "Campo Río Claro" }]);
  });

  it("still loads when the class and Field catalogs fail", async () => {
    classesMock.mockRejectedValue(new Error("down"));
    fieldsMock.mockRejectedValue(new Error("down"));
    const { body } = await render();
    expect(body.props.classOptions).toEqual([]);
    expect(body.props.fieldOptions).toEqual([]);
    expect(body.props.requests).toHaveLength(1);
  });

  it("hands the counts to the list and words the whole queue in the finding, whatever the filters say", async () => {
    listMock.mockImplementation(async (query: { limit: number; q?: string }) =>
      query.limit === 1 ? page({ PENDING_REVIEW: 7, APPROVED: 0, REJECTED: 0 }) : page({ PENDING_REVIEW: 1, APPROVED: 6, REJECTED: 3 }),
    );
    const { header, body } = await render({ q: "ana" });
    expect(body.props.counts).toEqual({ PENDING_REVIEW: 1, APPROVED: 6, REJECTED: 3 });
    // 7 waiting in the whole queue, not the 1 the "ana" filter leaves.
    expect(JSON.stringify(header.props.description)).toContain('findingCount:{\\"count\\":7}');
  });

  it("falls back to the plain description and an error block when the list fails", async () => {
    listMock.mockImplementation(async (query: { limit: number }) => {
      if (query.limit === 1) return page();
      throw new ApiError("boom", 500, {});
    });
    const { header, body } = await render();
    expect(header.props.description).toBe(messages.institutional_certificate_requests.page.description);
    expect(body.props.title).toBe(messages.institutional_certificate_requests.page.loadError.title);
    expect(body.props.retry).toBe(true);
  });
});
