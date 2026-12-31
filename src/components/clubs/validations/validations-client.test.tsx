import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { ApiError } from "@/lib/api/client";
import type {
  EvidenceReviewSummary,
  PendingClassItem,
  PendingHonorItem,
  ResolvedDecision,
} from "@/lib/api/evidence-review";
import type { HonorInstructorProposal } from "@/lib/api/honor-instructor-proposals";

vi.mock("next-intl", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next-intl")>()),
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values && "count" in values && typeof values.count === "number" && key === "selected"
      ? `${key}:${values.count}`
      : key,
  useLocale: () => "es",
  useFormatter: () => ({
    list: (items: string[]) => items.join(", "),
    dateTime: () => "10:00",
  }),
}));

let search = "";
const replace = vi.fn();
const refresh = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh, push }),
  usePathname: () => "/dashboard/clubs/validations",
  useSearchParams: () => new URLSearchParams(search),
}));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const api = vi.hoisted(() => ({
  getEvidenceSummary: vi.fn(),
  getEvidencePending: vi.fn(),
  getEvidenceResolved: vi.fn(),
  getEvidenceDetail: vi.fn(),
  getEvidenceHistory: vi.fn(),
  approveEvidence: vi.fn(),
  rejectEvidence: vi.fn(),
  bulkApproveEvidence: vi.fn(),
}));
vi.mock("@/lib/api/evidence-review", () => api);

const proposalsApi = vi.hoisted(() => ({
  getHonorInstructorProposals: vi.fn(),
  approveHonorInstructorProposal: vi.fn(),
  rejectHonorInstructorProposal: vi.fn(),
}));
vi.mock("@/lib/api/honor-instructor-proposals", () => proposalsApi);

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

import { ValidationsClient } from "./validations-client";

const DAY = 86_400_000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY).toISOString();

function club(id: number, name: string) {
  return { club_id: id, club_name: name, club_section_id: id, club_section_name: "Conquistadores" };
}

function honor(id: number, member: string, name: string, days: number, extra: Partial<PendingHonorItem> = {}): PendingHonorItem {
  return {
    id,
    type: "honor",
    status: "PENDING_REVIEW",
    member_name: member,
    member_id: `u-${id}`,
    entity_name: name,
    section_name: name,
    entity_description: null,
    module_name: null,
    file_count: 3,
    submitted_at: daysAgo(days),
    validated_at: null,
    rejection_reason: null,
    ...club(1, "Club Orión"),
    club_type: { id: 2, name: "Conquistadores" },
    local_field: { id: 1, name: "Campo Valle Alto" },
    due_at: new Date(Date.now() + (7 - days) * DAY).toISOString(),
    is_late: days >= 7,
    honor_id: id,
    honor_image: null,
    honor_category: { id: 1, name: "Naturaleza" },
    requirements_total: 3,
    requirements_completed: 3,
    completion_mode: "IN_APP",
    instructor: { kind: "USER", display_name: "Elena Fuentes" },
    has_completed_format: false,
    ...extra,
  } as PendingHonorItem;
}

function classItem(id: number, member: string, requirement: string, days = 2): PendingClassItem {
  return {
    id,
    type: "class",
    status: "SUBMITTED",
    member_name: member,
    member_id: `u-${id}`,
    entity_name: "Amigo",
    section_name: requirement,
    entity_description: null,
    module_name: "Arte de acampar",
    file_count: 2,
    submitted_at: daysAgo(days),
    validated_at: null,
    rejection_reason: null,
    ...club(1, "Club Orión"),
    club_type: { id: 2, name: "Conquistadores" },
    local_field: { id: 1, name: "Campo Valle Alto" },
    due_at: new Date(Date.now() + (7 - days) * DAY).toISOString(),
    is_late: false,
    class_id: 4,
    class_asset_code: "CQ-01",
  } as PendingClassItem;
}

function proposal(id: string, member: string): HonorInstructorProposal {
  return {
    proposal_id: id,
    status: "PENDING",
    created_at: daysAgo(3),
    honor: { honor_id: 5, name: "Nudos", honor_image: null, category: { honor_category_id: 1, name: "Recreación" }, approved_at: daysAgo(90) },
    member: { user_id: "u-9", display_name: member, club: { id: 1, name: "Club Orión" }, club_type: { id: 2, name: "Conquistadores" }, local_field: { id: 1, name: "Campo Valle Alto" } },
    current_instructor: { kind: "EXTERNAL", display_name: "Prof. Julián Rey" },
    proposed_instructor: { kind: "USER", display_name: "Elena Fuentes" },
  };
}

const SUMMARY: EvidenceReviewSummary = {
  honor: { pending: 3, late: 1, oldest_submitted_at: daysAgo(9) },
  class: { pending: 2, late: 0, oldest_submitted_at: daysAgo(2) },
  instructor_proposals: { pending: 1 },
  filters: {
    local_fields: [{ id: 1, name: "Campo Valle Alto" }],
    clubs: [
      { id: 1, name: "Club Orión", local_field_id: 1, club_type_ids: [2] },
      { id: 9, name: "Club Pléyades", local_field_id: 1, club_type_ids: [1, 2] },
    ],
  },
};

const HONOR_DETAIL = {
  id: 10,
  type: "honor",
  instructor: { kind: "USER", user_id: "u-9", display_name: "Elena Fuentes" },
  completed_at: "2026-12-03",
  files: [],
  honor_review_packet: {
    completion_mode: "IN_APP",
    progress: { total_requirements: 2, completed_count: 1, progress_percentage: 50 },
    completed_format_file: null,
    general_files: [],
    requirement_files: [],
    requirements: [
      {
        requirement_id: 1,
        requirement_number: "1",
        display_label: null,
        parent_id: null,
        full_label: "1",
        requirement_text: "Identificar diez especies",
        requires_evidence: true,
        completed: true,
        text_response: null,
        completed_at: null,
        evidence_count: 1,
        evidences: [
          { evidence_file_id: 1, file_url: "https://files/a.jpg", file_name: "a.jpg", file_type: "image/jpeg", uploaded_at: "2026-12-03" },
        ],
      },
      {
        requirement_id: 2,
        requirement_number: "2",
        display_label: "e",
        parent_id: 1,
        full_label: "1e",
        requirement_text: "Cultivar un cactus",
        requires_evidence: true,
        completed: false,
        text_response: null,
        completed_at: null,
        evidence_count: 0,
        evidences: [],
      },
    ],
  },
};

function pending(rows: (PendingHonorItem | PendingClassItem)[], late = 0) {
  return { data: rows, total: rows.length, page: 1, limit: 20, late_total: late };
}

function renderClient(access = { queue: true, proposals: true }, clubTypes = [{ id: 1, name: "Aventureros" }, { id: 2, name: "Conquistadores" }]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ValidationsClient access={access} clubTypes={clubTypes} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  search = "";
  api.getEvidenceSummary.mockResolvedValue(SUMMARY);
  api.getEvidencePending.mockImplementation(async (type: string) =>
    type === "honor"
      ? pending([honor(10, "Renata Cruz", "Cactus", 2), honor(11, "Tomás Aguirre", "Nudos", 9)], 1)
      : pending([classItem(20, "Emilio Vargas", "Armar una carpa"), classItem(21, "Lucía Navarro", "Servir a otros")]),
  );
  api.getEvidenceResolved.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20 });
  api.getEvidenceDetail.mockResolvedValue(HONOR_DETAIL);
  api.getEvidenceHistory.mockResolvedValue([]);
  api.approveEvidence.mockResolvedValue({ id: 10, type: "honor", status: "APPROVED" });
  api.rejectEvidence.mockResolvedValue({ id: 10, type: "honor", status: "REJECTED" });
  api.bulkApproveEvidence.mockResolvedValue({ succeeded: [20, 21], failed: [] });
  proposalsApi.getHonorInstructorProposals.mockResolvedValue({ items: [proposal("p1", "Camila Ibarra")], total: 1, page: 1, limit: 20 });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("tabs", () => {
  it("shows the three kinds plus Resueltas, with the pending count in each chip", async () => {
    renderClient();
    await waitFor(() =>
      expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
        "tabs.honors3",
        "tabs.classestabs.classesShort2",
        "tabs.instructors1",
        "tabs.resolved",
      ]),
    );
  });

  it("hides Instructores without the proposals capability", async () => {
    renderClient({ queue: true, proposals: false });
    await screen.findAllByRole("tab");
    expect(screen.queryByRole("tab", { name: /tabs.instructors/ })).toBeNull();
    expect(proposalsApi.getHonorInstructorProposals).not.toHaveBeenCalled();
  });

  it("writes the tab to the URL, and the first tab leaves no param", async () => {
    const user = userEvent.setup();
    renderClient();
    await screen.findAllByRole("tab");
    await user.click(screen.getByRole("tab", { name: /tabs.instructors/ }));
    expect(replace).toHaveBeenLastCalledWith("/dashboard/clubs/validations?tab=instructors", { scroll: false });
  });

  it("moves between tabs with the arrow keys", async () => {
    const user = userEvent.setup();
    renderClient();
    const first = (await screen.findAllByRole("tab"))[0]!;
    first.focus();
    await user.keyboard("{ArrowRight}");
    expect(replace).toHaveBeenLastCalledWith("/dashboard/clubs/validations?tab=classes", { scroll: false });
  });

  it("opens the tab named by a legacy value", async () => {
    search = "tab=evidence";
    renderClient();
    expect((await screen.findAllByText("Armar una carpa")).length).toBeGreaterThan(0);
    expect(api.getEvidencePending).toHaveBeenCalledWith("class", 1, 20, {});
  });

  it("states what waits and how much is late in one sentence", async () => {
    renderClient();
    expect(await screen.findByText("finding.waiting")).toBeTruthy();
    expect(screen.getByText("finding.late")).toBeTruthy();
  });
});

describe("filters in the URL", () => {
  it("sends the search to the server and the URL after a pause", async () => {
    renderClient();
    await screen.findAllByText("Cactus");
    vi.useFakeTimers();
    fireEvent.change(screen.getByLabelText("search.label"), { target: { value: "nudos" } });
    expect(replace).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(replace).toHaveBeenLastCalledWith("/dashboard/clubs/validations?q=nudos", { scroll: false });
  });

  it("filters by club and club type, and shows the field select only with several fields", async () => {
    const user = userEvent.setup();
    search = "q=a&page=3";
    renderClient();
    await screen.findAllByText("Cactus");
    expect(screen.queryByLabelText("filters.field")).toBeNull();
    await user.selectOptions(screen.getByLabelText("filters.club"), "9");
    expect(replace).toHaveBeenLastCalledWith("/dashboard/clubs/validations?q=a&club_id=9", { scroll: false });
    await user.selectOptions(screen.getByLabelText("filters.type"), "1");
    expect(replace).toHaveBeenLastCalledWith("/dashboard/clubs/validations?q=a&club_type_id=1", { scroll: false });
  });

  it("shows the local field select for an actor with more than one", async () => {
    api.getEvidenceSummary.mockResolvedValue({
      ...SUMMARY,
      filters: { ...SUMMARY.filters, local_fields: [{ id: 1, name: "Valle" }, { id: 2, name: "Río" }] },
    });
    renderClient();
    expect(await screen.findByLabelText("filters.field")).toBeTruthy();
  });

  it("reads the filters from the URL into the request and clears them from the empty state", async () => {
    const user = userEvent.setup();
    search = "q=zzz&club_id=9";
    api.getEvidencePending.mockResolvedValue(pending([]));
    renderClient();
    expect(await screen.findByText("filteredEmpty")).toBeTruthy();
    expect(api.getEvidencePending).toHaveBeenCalledWith("honor", 1, 20, { q: "zzz", club_id: 9 });
    await user.click(screen.getByRole("button", { name: "filters.clear" }));
    expect(replace).toHaveBeenLastCalledWith("/dashboard/clubs/validations", { scroll: false });
  });

  it("only searches in Instructores", async () => {
    search = "tab=instructors&q=nudos";
    renderClient();
    await screen.findAllByText("Camila Ibarra");
    expect(screen.queryByLabelText("filters.club")).toBeNull();
    expect(proposalsApi.getHonorInstructorProposals).toHaveBeenCalledWith(expect.objectContaining({ status: "PENDING", q: "nudos", page: 1 }));
  });
});

describe("states", () => {
  it("shows the empty copy of the tab", async () => {
    api.getEvidencePending.mockResolvedValue(pending([]));
    renderClient();
    expect(await screen.findByText("empty.honors.title")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "start" })).toBeNull();
  });

  it("shows a loading state and then the rows", async () => {
    let release: (value: unknown) => void = () => undefined;
    api.getEvidencePending.mockImplementation(() => new Promise((resolve) => (release = resolve)));
    renderClient();
    expect(await screen.findByRole("status", { name: "loading" })).toBeTruthy();
    release(pending([honor(10, "Renata Cruz", "Cactus", 2)]));
    expect((await screen.findAllByText("Cactus"))[0]).toBeTruthy();
  });

  it("shows an error with retry and never an empty list", async () => {
    const user = userEvent.setup();
    api.getEvidencePending.mockRejectedValueOnce(new ApiError("boom", 500, null));
    renderClient();
    expect(await screen.findByText("loadError")).toBeTruthy();
    expect(screen.queryByText("empty.honors.title")).toBeNull();
    await user.click(screen.getByRole("button", { name: /retry|reintentar/i }));
    expect((await screen.findAllByText("Cactus"))[0]).toBeTruthy();
  });

  it("marks late rows and names the section logo of each club", async () => {
    renderClient();
    const late = await screen.findByTestId("queue-row-honor:11");
    expect(late.querySelector('[data-late="true"]')).toBeTruthy();
    expect(within(late).getAllByText("Conquistadores").length).toBeGreaterThan(0);
  });
});

describe("the decision sheet", () => {
  it("opens from a row with the requirements, flags the unmarked one and approves then advances", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    expect(await screen.findByText("Identificar diez especies")).toBeTruthy();
    expect(screen.getByText("missingOne")).toBeTruthy();
    expect(screen.getByText("Cultivar un cactus")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "approve.andNext" }));
    await waitFor(() => expect(api.approveEvidence).toHaveBeenCalledWith("honor", 10));
    expect(toast.success).toHaveBeenCalledWith("toast.approved.honor");
    // The sheet moves to the next specialty of the tab.
    expect(await screen.findByRole("heading", { name: "Nudos" })).toBeTruthy();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("shows the requirement number once: in the badge when unmarked, as a text prefix only when completed", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    await screen.findByText("Cultivar un cactus");
    // Completed: the badge holds a check, so the number stays as a text prefix.
    expect(screen.getByText("1.")).toBeTruthy();
    // Not completed sub-item: number only in the badge, no "e)" prefix.
    expect(screen.getAllByText("e")).toHaveLength(1);
    expect(screen.queryByText("e)")).toBeNull();
  });

  it("prefixes a completed sub-item with its letter", async () => {
    const user = userEvent.setup();
    const packet = HONOR_DETAIL.honor_review_packet;
    api.getEvidenceDetail.mockResolvedValue({
      ...HONOR_DETAIL,
      honor_review_packet: {
        ...packet,
        requirements: packet.requirements.map((r) => ({ ...r, completed: true })),
      },
    });
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    await screen.findByText("Cultivar un cactus");
    expect(screen.getByText("1.")).toBeTruthy();
    expect(screen.getByText("e)")).toBeTruthy();
  });

  it("does not ask for sub-items a «choose N» group no longer needs", async () => {
    const user = userEvent.setup();
    const [group, item] = HONOR_DETAIL.honor_review_packet.requirements;
    api.getEvidenceDetail.mockResolvedValue({
      ...HONOR_DETAIL,
      honor_review_packet: {
        ...HONOR_DETAIL.honor_review_packet,
        progress: { total_requirements: 1, completed_count: 1, progress_percentage: 100 },
        requirements: [
          { ...group, is_choice_group: true, choice_min: 1 },
          { ...item, requirement_id: 3, completed: true, requirement_text: "Regar un cactus" },
          { ...item, optional: true },
        ],
      },
    });
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));

    expect(await screen.findByText("notNeeded")).toBeTruthy();
    expect(screen.queryByText("notMarked")).toBeNull();
    expect(screen.queryByText("missingOne")).toBeNull();
  });

  it("does not flag requirements as unmarked for a specialty taken outside the app", async () => {
    const user = userEvent.setup();
    api.getEvidenceDetail.mockResolvedValue({
      ...HONOR_DETAIL,
      honor_review_packet: { ...HONOR_DETAIL.honor_review_packet, completion_mode: "EXTERNAL" },
    });
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    await screen.findByText("Cultivar un cactus");

    expect(screen.queryByText("notMarked")).toBeNull();
    expect(screen.queryByText("missingOne")).toBeNull();
    expect(screen.getByText("externalNote")).toBeTruthy();
  });

  it("offers «Aprobar» when it is the last one and closes after it", async () => {
    const user = userEvent.setup();
    api.getEvidencePending.mockResolvedValue(pending([honor(10, "Renata Cruz", "Cactus", 2)]));
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    await user.click(await screen.findByRole("button", { name: "approve.last" }));
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith("toast.nothingLeft"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("starts at the oldest row of the tab", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByRole("button", { name: "start" }));
    expect(await screen.findByRole("heading", { name: "Cactus" })).toBeTruthy();
  });

  it("walks the tab with j and k", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    await screen.findByRole("heading", { name: "Cactus" });
    await user.keyboard("j");
    expect(await screen.findByRole("heading", { name: "Nudos" })).toBeTruthy();
    await user.keyboard("k");
    expect(await screen.findByRole("heading", { name: "Cactus" })).toBeTruthy();
  });

  it("rejects with a reason of 5 to 500 characters and shows the error inline otherwise", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    await user.click(await screen.findByRole("button", { name: "reject.start" }));

    const box = screen.getByLabelText("reject.label");
    await user.type(box, "abc");
    await user.click(screen.getByRole("button", { name: "reject.confirm" }));
    expect(api.rejectEvidence).not.toHaveBeenCalled();
    expect(screen.getByText("reject.error")).toBeTruthy();
    expect(box.getAttribute("aria-invalid")).toBe("true");

    await user.type(box, "de");
    await user.click(screen.getByRole("button", { name: "reject.confirm" }));
    await waitFor(() => expect(api.rejectEvidence).toHaveBeenCalledWith("honor", 10, "abcde"));
    expect(toast.success).toHaveBeenCalledWith("toast.rejected.honor");
  });

  it("fills the reason from the frequent ones", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    await user.click(await screen.findByRole("button", { name: "reject.start" }));
    await user.click(screen.getByRole("button", { name: "reject.reasons.unreadable" }));
    expect((screen.getByLabelText("reject.label") as HTMLTextAreaElement).value).toBe("reject.reasons.unreadable");
  });

  it("keeps the sheet and toasts when the decision fails", async () => {
    const user = userEvent.setup();
    api.approveEvidence.mockRejectedValue(new ApiError("Sin permiso", 500, null));
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    await user.click(await screen.findByRole("button", { name: "approve.andNext" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Cactus" })).toBeTruthy();
  });

  it("opens the file viewer with the caption of its requirement", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    await user.click(await screen.findByRole("button", { name: "open" }));
    const viewer = await screen.findByTestId("file-viewer");
    expect(within(viewer).getByText("viewer.requirementCaption")).toBeTruthy();
    expect(within(viewer).getByRole("img", { name: "a.jpg" })).toBeTruthy();
  });

  it("numbers the requirements and names the missing sub-item with its full label", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    expect(await screen.findByText("1.")).toBeTruthy();
    // The unmarked sub-item carries its letter only in the badge.
    expect(screen.queryByText("e)")).toBeNull();
    expect(screen.getByText("missingOne")).toBeTruthy();
  });

  it("falls back to the file tile when the image fails to load", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    const open = await screen.findByRole("button", { name: "open" });
    const img = open.querySelector("img");
    expect(img).not.toBeNull();
    fireEvent.error(img!);
    expect(open.querySelector("img")).toBeNull();
    expect(within(open).getAllByText("a.jpg").length).toBe(2);
  });

  it("shows the previous rejection when the item was sent again", async () => {
    const user = userEvent.setup();
    api.getEvidenceHistory.mockResolvedValue([
      { action: "SUBMITTED", performed_by_name: "Renata", comment: null, created_at: daysAgo(30) },
      { action: "REJECTED", performed_by_name: "Mateo", comment: "Faltan las fotos", created_at: daysAgo(10) },
      { action: "SUBMITTED", performed_by_name: "Renata", comment: null, created_at: daysAgo(2) },
    ]);
    renderClient();
    await user.click(await screen.findByTestId("queue-row-honor:10"));
    expect(await screen.findByText("previouslyRejected")).toBeTruthy();
    expect(screen.getByRole("button", { name: "show" })).toBeTruthy();
  });
});

describe("instructor proposals", () => {
  beforeEach(() => {
    search = "tab=instructors";
    proposalsApi.approveHonorInstructorProposal.mockResolvedValue({});
    proposalsApi.rejectHonorInstructorProposal.mockResolvedValue({});
  });

  it("approves through the proposals endpoint", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByTestId("queue-row-proposal:p1"));
    await user.click(await screen.findByRole("button", { name: /approve\./ }));
    await waitFor(() => expect(proposalsApi.approveHonorInstructorProposal).toHaveBeenCalledWith("p1"));
    expect(api.approveEvidence).not.toHaveBeenCalled();
  });

  it("rejects through the proposals endpoint with the reason", async () => {
    const user = userEvent.setup();
    renderClient();
    await user.click(await screen.findByTestId("queue-row-proposal:p1"));
    await user.click(await screen.findByRole("button", { name: "reject.start" }));
    await user.type(screen.getByLabelText("reject.label"), "No tiene la especialidad");
    await user.click(screen.getByRole("button", { name: "reject.confirm" }));
    await waitFor(() =>
      expect(proposalsApi.rejectHonorInstructorProposal).toHaveBeenCalledWith("p1", { reason: "No tiene la especialidad" }),
    );
  });

  it("leaves only «Rechazar» when the proposed instructor is no longer valid", async () => {
    const user = userEvent.setup();
    proposalsApi.approveHonorInstructorProposal.mockRejectedValue(
      new ApiError("x", 422, { code: "HONOR_INSTRUCTOR_INVALID" }),
    );
    renderClient();
    await user.click(await screen.findByTestId("queue-row-proposal:p1"));
    await user.click(await screen.findByRole("button", { name: /approve\./ }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByRole("button", { name: /approve\./ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "reject.start" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("bulk approval of class requirements", () => {
  beforeEach(() => {
    search = "tab=classes";
  });

  it("offers checkboxes only in Requisitos de clase", async () => {
    search = "";
    renderClient();
    await screen.findAllByText("Cactus");
    expect(screen.queryByLabelText("bulk.selectAll")).toBeNull();
  });

  it("selects the visible rows, confirms in a dialog and approves them in one call", async () => {
    const user = userEvent.setup();
    renderClient();
    await screen.findAllByText("Armar una carpa");
    await user.click(screen.getByLabelText("bulk.selectAll"));
    const bar = screen.getByRole("region", { name: "bulk.region" });
    expect(within(bar).getByText("bulk.selected")).toBeTruthy();
    await user.click(within(bar).getByRole("button", { name: "bulk.approve" }));

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("bulk.confirmTitle")).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "bulk.approve" }));

    await waitFor(() => expect(api.bulkApproveEvidence).toHaveBeenCalledWith({ ids: [20, 21], type: "class" }));
    expect(toast.success).toHaveBeenCalledWith("bulk.done");
    await waitFor(() => expect(screen.queryByRole("region", { name: "bulk.region" })).toBeNull());
  });

  it("reports a partial failure and keeps the ones that failed selected", async () => {
    const user = userEvent.setup();
    api.bulkApproveEvidence.mockResolvedValue({ succeeded: [20], failed: [{ id: 21, reason: "ya decidido" }] });
    renderClient();
    await screen.findAllByText("Armar una carpa");
    await user.click(screen.getByLabelText("bulk.selectAll"));
    await user.click(screen.getByRole("button", { name: "bulk.approve" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "bulk.approve" }));
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith("bulk.partial"));
    expect(toast.success).not.toHaveBeenCalled();
    expect((await screen.findAllByLabelText("bulk.selectRow")).length).toBeGreaterThan(0);
    const bar = screen.getByRole("region", { name: "bulk.region" });
    expect(within(bar).getByText("bulk.selected")).toBeTruthy();
  });

  it("keeps the dialog open with the message when the request fails", async () => {
    const user = userEvent.setup();
    api.bulkApproveEvidence.mockRejectedValue(new ApiError("Red caída", 0, null));
    renderClient();
    await screen.findAllByText("Armar una carpa");
    await user.click(screen.getByLabelText("bulk.selectAll"));
    await user.click(screen.getByRole("button", { name: "bulk.approve" }));
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "bulk.approve" }));
    expect(await within(dialog).findByText("Red caída")).toBeTruthy();
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toBeTruthy();
  });

  it("clears the selection", async () => {
    const user = userEvent.setup();
    renderClient();
    await screen.findAllByText("Armar una carpa");
    await user.click(screen.getAllByLabelText("bulk.selectRow")[0]!);
    await user.click(screen.getByRole("button", { name: "bulk.clear" }));
    expect(screen.queryByRole("region", { name: "bulk.region" })).toBeNull();
  });
});

describe("resolved decisions", () => {
  const RESOLVED: ResolvedDecision = {
    kind: "honor",
    id: 77,
    member: { id: "u-1", name: "Valeria Soto" },
    club: { id: 1, name: "Club Pléyades" },
    club_type: { id: 2, name: "Conquistadores" },
    local_field: { id: 1, name: "Campo Valle Alto" },
    what: "Orden unido",
    honor_id: 3,
    honor_image: null,
    honor_category: null,
    class_id: null,
    class_name: null,
    class_asset_code: null,
    module_name: null,
    current_instructor: null,
    proposed_instructor: null,
    decision: "REJECTED",
    decided_at: daysAgo(1),
    decided_by_name: "Mateo Herrera",
    reason: "El archivo no se puede leer",
  };

  it("opens a resolved row read-only with who, when and why", async () => {
    const user = userEvent.setup();
    search = "tab=resolved";
    api.getEvidenceResolved.mockResolvedValue({ data: [RESOLVED], total: 1, page: 1, limit: 20 });
    renderClient();
    await user.click(await screen.findByTestId("queue-row-resolved:honor:77"));
    expect(await screen.findAllByText("rejected")).toBeTruthy();
    expect(screen.getByText(/reason/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "approve.last" })).toBeNull();
    expect(screen.queryByRole("button", { name: "reject.start" })).toBeNull();
    expect(api.getEvidenceHistory).toHaveBeenCalledWith("honor", 77);
  });
});
