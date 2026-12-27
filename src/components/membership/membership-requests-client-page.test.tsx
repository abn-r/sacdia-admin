/**
 * MembershipRequestsClientPage: section picker + lazy per-section list.
 * In verify-only mode the list is rendered without approve / reject, and a
 * 403 GUARD_CLUB_SCOPE_REQUIRED explains the section is out of scope (by code).
 */

import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { testMessages as messages } from "@/components/requests/test-intl";
import type {
  CoordinatorConsentPendingPage,
  MembershipRequest,
} from "@/lib/api/membership-requests";
import { TooltipProvider } from "@/components/ui/tooltip";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
// Radix Select needs these in jsdom.
Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});

/* eslint-disable @typescript-eslint/no-explicit-any */
const mockList = vi.fn<(...args: any[]) => Promise<MembershipRequest[]>>();
const mockGetEvidence = vi.fn<(...args: any[]) => Promise<unknown>>();
const mockApprove = vi.fn<(...args: any[]) => Promise<unknown>>();
const mockQueue = vi.fn<(...args: any[]) => Promise<CoordinatorConsentPendingPage>>();
/* eslint-enable @typescript-eslint/no-explicit-any */

const navReplace = vi.fn();
const navSearch = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: navReplace, push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/dashboard/test",
  useSearchParams: () => new URLSearchParams(navSearch),
}));

vi.mock("@/lib/api/membership-requests", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/api/membership-requests")>();
  return {
    ...original,
    listMembershipRequestsFromClient: (...args: unknown[]) => mockList(...args),
    getConsentEvidence: (...args: unknown[]) => mockGetEvidence(...args),
    approveMembershipRequest: (...args: unknown[]) => mockApprove(...args),
    listCoordinatorConsentPendingFromClient: (...args: unknown[]) => mockQueue(...args),
  };
});

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

import { MembershipRequestsClientPage } from "@/components/membership/membership-requests-client-page";
import { ApiError } from "@/lib/api/client";

const clientMsg = messages.membership.client;
const tableMsg = messages.membership.table;
const consentMsg = messages.membership.consent;
const queueMsg = messages.membership.queue;

const sections = [
  { club_section_id: 7, label: "Club Águilas · Conquistadores" },
  { club_section_id: 9, label: "Club Halcones · Aventureros" },
];

function pendingMinor(): MembershipRequest {
  return {
    assignment_id: "asg-minor",
    club_section_id: 7,
    status: "pending",
    created_at: "2026-10-01T00:00:00.000Z",
    users: { user_id: "u-m", name: "Ana", paternal_last_name: "Pérez", email: null },
    roles: { role_id: "r", role_name: "member" },
    consent: {
      required: true,
      dependent: true,
      guardianship_id: "g-1",
      status: "pending",
      evidence_uploaded: true,
      guardians: [],
    },
  };
}

function renderPage(
  mode?: "approve" | "verify-only",
  pageSections: Array<{
    club_section_id: number;
    label: string;
    mode?: "approve" | "verify-only";
    pending?: number;
  }> = sections,
  coordinatorQueue?: boolean,
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <NextIntlClientProvider locale="es" messages={messages}>
        <TooltipProvider>
          <MembershipRequestsClientPage
            sections={pageSections}
            {...(mode ? { mode } : {})}
            {...(coordinatorQueue ? { coordinatorQueue } : {})}
          />
        </TooltipProvider>
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("MembershipRequestsClientPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockList.mockResolvedValue([pendingMinor()]);
    mockGetEvidence.mockResolvedValue({
      url: "https://r2.example/signed",
      expires_in: 900,
      content_type: "image/jpeg",
      uploaded_at: "2026-10-02T12:00:00.000Z",
    });
  });

  afterEach(() => cleanup());

  it("self-registered adult: shows the declared age and approves only after confirming it", async () => {
    const user = userEvent.setup();
    const ageMsg = messages.queues.requests.membership.sheet.ageConfirm;
    mockApprove.mockResolvedValue({});
    mockList.mockResolvedValue([
      {
        assignment_id: "asg-adult",
        club_section_id: 7,
        status: "pending",
        created_at: "2026-10-01T00:00:00.000Z",
        users: { user_id: "u-a", name: "Luis", paternal_last_name: "Gómez", email: "luis@example.com" },
        roles: { role_id: "r", role_name: "member" },
        consent: null,
        declared_age: 35,
        age_confirmation_required: true,
      },
    ]);
    renderPage("approve");

    expect(await screen.findByText("Declara 35 años")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Revisar: Luis Gómez/ }));
    const sheet = await screen.findByRole("dialog");
    await user.click(
      within(sheet).getByRole("button", { name: messages.queues.requests.membership.sheet.approve }),
    );
    const alert = await screen.findByRole("alertdialog");
    expect(within(alert).getByRole("button", { name: ageMsg.confirm })).toBeDisabled();
    expect(mockApprove).not.toHaveBeenCalled();
    await user.click(within(alert).getByLabelText(ageMsg.checkbox));
    await user.click(within(alert).getByRole("button", { name: ageMsg.confirm }));
    await waitFor(() => expect(mockApprove).toHaveBeenCalledWith(7, "asg-adult", true));
  });

  it("loads only the first section on mount (lazy per section)", async () => {
    renderPage("verify-only");

    await screen.findByText(messages.queues.requests.membership.consentPending);
    expect(mockList).toHaveBeenCalledTimes(1);
    expect(mockList).toHaveBeenCalledWith(7);
  });

  it("shows what waits in each section in the picker", async () => {
    renderPage("approve", [
      { club_section_id: 9, label: "Club Halcones · Aventureros", pending: 2 },
      { club_section_id: 7, label: "Club Águilas · Conquistadores" },
    ]);

    // Opens on the first section (the one with pending requests) and its count shows.
    await waitFor(() => expect(mockList).toHaveBeenCalledWith(9));
    expect(screen.getByRole("combobox")).toHaveTextContent("2 pendientes");
  });

  it("verify-only: the loaded list has the verify action and no approve / reject", async () => {
    renderPage("verify-only");

    await screen.findByRole("button", { name: /Verificar ficha/ });
    expect(screen.queryByRole("button", { name: /Revisar/ })).toBeNull();
  });

  it("default mode keeps approve and reject inside the guardian-form sheet (regression)", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("button", { name: /Verificar ficha/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText(consentMsg.dialog.approve_checkbox)).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: messages.queues.requests.membership.verify.rejectAction }),
    ).toBeInTheDocument();
  });

  it("403 GUARD_CLUB_SCOPE_REQUIRED: shows the out-of-scope message, not the table", async () => {
    mockList.mockRejectedValue(
      new ApiError("Forbidden resource", 403, { code: "GUARD_CLUB_SCOPE_REQUIRED" }),
    );
    renderPage("verify-only");

    expect(await screen.findByText(clientMsg.load_error_scope)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Verificar ficha/ })).toBeNull();
  });

  it("any other 403 keeps the generic permission message", async () => {
    mockList.mockRejectedValue(
      new ApiError("Forbidden resource", 403, { code: "GUARD_PERMISSION_DENIED" }),
    );
    renderPage("verify-only");

    await waitFor(() =>
      expect(screen.getByText(clientMsg.load_error_permission)).toBeInTheDocument(),
    );
  });

  it("switching section loads that section's list lazily and keeps verify-only", async () => {
    const user = userEvent.setup();
    renderPage("verify-only");
    await screen.findByText(messages.queues.requests.membership.consentPending);

    mockList.mockResolvedValueOnce([]);
    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: sections[1].label }));

    await waitFor(() => expect(mockList).toHaveBeenLastCalledWith(9));
    expect(mockList).toHaveBeenCalledTimes(2);
    expect(await screen.findByText(tableMsg.empty_title_verify_only)).toBeInTheDocument();
  });

  it("opens the consent dialog from a covered section, without the approve option", async () => {
    const user = userEvent.setup();
    renderPage("verify-only");

    await user.click(await screen.findByRole("button", { name: /Verificar ficha/ }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Ficha del tutor de Ana/)).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(consentMsg.dialog.approve_checkbox)).toBeNull();
    await waitFor(() => expect(mockGetEvidence).toHaveBeenCalledWith(7, "asg-minor"));
  });

  describe("per-section review mode (coordinator who also approves in a club)", () => {
    const mixed = [
      { club_section_id: 7, label: "Club Águilas · Conquistadores", mode: "verify-only" as const },
      { club_section_id: 9, label: "Club Halcones · Aventureros", mode: "approve" as const },
    ];

    it("a coordinator-only section shows verify-only UI even on an approve page", async () => {
      renderPage("approve", mixed);

      const verify = await screen.findByRole("button", { name: /Verificar ficha/ });
      expect(verify).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Revisar/ })).toBeNull();

      const user = userEvent.setup();
      await user.click(verify);
      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).queryByLabelText(consentMsg.dialog.approve_checkbox)).toBeNull();
    });

    it("an own-club section shows the approve UI", async () => {
      const user = userEvent.setup();
      renderPage("approve", mixed);
      await screen.findByRole("button", { name: /Verificar ficha/ });

      await user.click(screen.getByRole("combobox"));
      await user.click(await screen.findByRole("option", { name: mixed[1].label }));

      await user.click(await screen.findByRole("button", { name: /Verificar ficha/ }));
      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByLabelText(consentMsg.dialog.approve_checkbox)).toBeInTheDocument();
    });

    it("switching back from an own-club section to a coordinator one drops approve again", async () => {
      const user = userEvent.setup();
      renderPage("approve", [mixed[1], mixed[0]]);
      await screen.findByRole("button", { name: /Verificar ficha/ });

      await user.click(screen.getByRole("combobox"));
      await user.click(await screen.findByRole("option", { name: mixed[0].label }));

      await user.click(await screen.findByRole("button", { name: /Verificar ficha/ }));
      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).queryByLabelText(consentMsg.dialog.approve_checkbox)).toBeNull();
    });
  });
});

describe("MembershipRequestsClientPage: coordinator queue (all my sections)", () => {
  function queuePage(): CoordinatorConsentPendingPage {
    return {
      items: [
        {
          ...pendingMinor(),
          assignment_id: "asg-q",
          user_id: "u-q",
          expires_at: null,
          effective_expires_at: null,
          users: { user_id: "u-q", name: "Lucía", paternal_last_name: "Gómez", email: null },
          consent_form_uploaded_at: "2026-10-02T10:00:00.000Z",
          club_name: "Club Águilas",
          club_type_name: "Conquistadores",
          district_name: null,
        },
      ],
      total: 1,
      limit: 25,
      offset: 0,
      by_section: [
        {
          club_section_id: 9,
          club_name: "Club Halcones",
          club_type_name: "Aventureros",
          district_name: null,
          pending_consent_count: 1,
        },
      ],
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mockList.mockResolvedValue([pendingMinor()]);
    mockQueue.mockResolvedValue(queuePage());
    mockGetEvidence.mockResolvedValue({
      url: "https://r2.example/signed",
      expires_in: 900,
      content_type: "image/jpeg",
      uploaded_at: "2026-10-02T12:00:00.000Z",
    });
  });

  afterEach(() => cleanup());

  it("defaults to the aggregate queue and does not load any per-section list", async () => {
    renderPage("verify-only", sections, true);

    expect(await screen.findByText("Lucía Gómez")).toBeInTheDocument();
    expect(mockQueue).toHaveBeenCalledTimes(1);
    expect(mockList).not.toHaveBeenCalled();
    expect(screen.getByRole("combobox")).toHaveTextContent(queueMsg.all_sections);
  });

  it("without the queue flag the first section stays the default (regression)", async () => {
    renderPage("verify-only", sections);

    await screen.findByText(messages.queues.requests.membership.consentPending);
    expect(mockQueue).not.toHaveBeenCalled();
    expect(mockList).toHaveBeenCalledWith(7);

    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox"));
    expect(screen.queryByRole("option", { name: queueMsg.all_sections })).toBeNull();
  });

  it("picking a section in the selector switches to its own list (queue kept for later)", async () => {
    const user = userEvent.setup();
    renderPage("verify-only", sections, true);
    await screen.findByText("Lucía Gómez");

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: sections[1].label }));

    await waitFor(() => expect(mockList).toHaveBeenCalledWith(9));
    await screen.findByText(messages.queues.requests.membership.consentPending);
    expect(screen.queryByText("Lucía Gómez")).toBeNull();
  });

  it("the section summary chip switches to that section's list in the selector", async () => {
    const user = userEvent.setup();
    renderPage("verify-only", sections, true);
    await screen.findByText("Lucía Gómez");

    const summary = screen.getByRole("group", { name: queueMsg.summary_title });
    await user.click(within(summary).getByRole("button", { name: /Club Halcones/ }));

    await waitFor(() => expect(mockList).toHaveBeenCalledWith(9));
    expect(screen.getByRole("combobox")).toHaveTextContent(sections[1].label);
    expect(screen.queryByText("Lucía Gómez")).toBeNull();
  });

  it("can go back to all sections from the selector", async () => {
    const user = userEvent.setup();
    renderPage("verify-only", sections, true);
    await screen.findByText("Lucía Gómez");

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: sections[0].label }));
    await screen.findByText(messages.queues.requests.membership.consentPending);

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: queueMsg.all_sections }));

    expect(await screen.findByText("Lucía Gómez")).toBeInTheDocument();
  });
});

describe("MembershipRequestsClientPage pending in other sections", () => {
  afterEach(cleanup);

  it("says where the rest of the pending requests are and opens that section", async () => {
    mockList.mockResolvedValue([]);
    const user = userEvent.setup();
    render(
      <NextIntlClientProvider locale="es" messages={messages}>
        <QueryClientProvider client={new QueryClient()}>
          <TooltipProvider>
            <MembershipRequestsClientPage
              sections={[
                { ...sections[0]!, pending: 1 },
                { ...sections[1]!, pending: 1 },
              ]}
            />
          </TooltipProvider>
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );

    expect(screen.getByText(/Hay 1 solicitud pendiente en otra sección/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Club Halcones · Aventureros (1)" }));
    await waitFor(() => expect(mockList).toHaveBeenLastCalledWith(9));
  });
});
