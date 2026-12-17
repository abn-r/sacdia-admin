import { beforeEach, describe, expect, it, vi } from "vitest";

const apiRequestMock = vi.hoisted(() => vi.fn());
const apiRequestFromClientMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/api/client", () => ({
  apiRequest: apiRequestMock,
  apiRequestFromClient: apiRequestFromClientMock,
}));

import {
  approveInstitutionalCertificateRequest,
  getInstitutionalCertificateRequestDetail,
  listInstitutionalCertificateRequests,
  rejectInstitutionalCertificateRequest,
} from "@/lib/api/institutional-certificate-requests";

const BASE = "/admin/certificate-import-institutional-requests";

describe("institutional certificate requests API client", () => {
  beforeEach(() => {
    apiRequestMock.mockReset();
    apiRequestFromClientMock.mockReset();
  });

  it("sends the filters the contract names and nothing else", async () => {
    apiRequestMock.mockResolvedValue({ status: "ok", data: { items: [], total: 0, page: 2, limit: 20 } });
    await listInstitutionalCertificateRequests({
      status: "PENDING_REVIEW",
      class_id: 9,
      local_field_id: 3,
      q: "  ana ",
      sort: "newest",
      page: 2,
      limit: 20,
    });
    expect(apiRequestMock).toHaveBeenCalledWith(BASE, {
      params: { page: 2, limit: 20, status: "PENDING_REVIEW", class_id: 9, local_field_id: 3, q: "ana", sort: "newest" },
    });
  });

  it("leaves the status out for all, and keeps the defaults", async () => {
    apiRequestMock.mockResolvedValue({ items: [], total: 0, page: 1, limit: 50 });
    await listInstitutionalCertificateRequests({ status: "all" });
    expect(apiRequestMock).toHaveBeenCalledWith(BASE, { params: { page: 1, limit: 50 } });
  });

  it("returns the counts of the three states, zero when the API omits them", async () => {
    apiRequestMock.mockResolvedValueOnce({
      status: "ok",
      data: { items: [], total: 0, page: 1, limit: 50, counts: { PENDING_REVIEW: 4, APPROVED: 2, REJECTED: 1 } },
    });
    expect((await listInstitutionalCertificateRequests()).counts).toEqual({ PENDING_REVIEW: 4, APPROVED: 2, REJECTED: 1 });
    apiRequestMock.mockResolvedValueOnce({ items: [], total: 0, page: 1, limit: 50 });
    expect((await listInstitutionalCertificateRequests()).counts).toEqual({ PENDING_REVIEW: 0, APPROVED: 0, REJECTED: 0 });
  });

  it("reads one request", async () => {
    apiRequestMock.mockResolvedValue({ status: "ok", data: { request_id: "r1", attempt: 2 } });
    expect(await getInstitutionalCertificateRequestDetail("r1")).toEqual({ request_id: "r1", attempt: 2 });
    expect(apiRequestMock).toHaveBeenCalledWith(`${BASE}/r1`);
  });

  it("posts the decisions with the revision the reviewer saw", async () => {
    apiRequestFromClientMock.mockResolvedValue({ status: "ok", data: { request_id: "r1" } });
    await approveInstitutionalCertificateRequest("r1", { expected_revision: 3, comment: "ok" });
    expect(apiRequestFromClientMock).toHaveBeenLastCalledWith(`${BASE}/r1/approve`, {
      method: "POST",
      body: { expected_revision: 3, comment: "ok" },
    });
    await rejectInstitutionalCertificateRequest("r1", { expected_revision: 3, reason: "No coincide" });
    expect(apiRequestFromClientMock).toHaveBeenLastCalledWith(`${BASE}/r1/reject`, {
      method: "POST",
      body: { expected_revision: 3, reason: "No coincide" },
    });
  });
});
