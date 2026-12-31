"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserPlus } from "lucide-react";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { ErrorStateTableRow } from "@/components/shared/error-state";
import { errorStateFromError } from "@/lib/api/error-state";
import { CoordinatorConsentQueue } from "@/components/membership/coordinator-consent-queue";
import { SectionSearchSelect } from "@/components/membership/section-search-select";
import { PendingMembersTable } from "@/components/membership/pending-members-table";
import {
  getConsentErrorCode,
  listMembershipRequestsFromClient,
  type MembershipRequest,
} from "@/lib/api/membership-requests";
import { ApiError } from "@/lib/api/client";
import type { MembershipReviewMode } from "@/lib/auth/membership-review-mode";

// ─── Types ────────────────────────────────────────────────────────────────────

type SectionOption = {
  club_section_id: number;
  label: string;
  /** Review mode for this section; falls back to the page `mode`. */
  mode?: MembershipReviewMode;
  /** Requests waiting for the viewer here; the page opens on the first section that has some. */
  pending?: number;
};

interface MembershipRequestsClientPageProps {
  sections: SectionOption[];
  /**
   * Default mode for sections that do not carry their own. `verify-only` for
   * consent:verify reviewers without club_members:approve.
   */
  mode?: MembershipReviewMode;
  /**
   * The coordination scope says the viewer is a coordinator: offer "all my
   * sections" (one aggregate queue of consent forms) as the default view, next
   * to the per-section picker.
   */
  coordinatorQueue?: boolean;
  /**
   * The viewer reaches every club (global approver): `sections` is only the
   * first page of clubs, so the picker searches the API as the user types.
   */
  searchable?: boolean;
}

const ALL_SECTIONS = "all";

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * One section at a time: the list is fetched lazily when a section is picked
 * (react-query, 60 s stale), never for every covered section at once. The
 * endpoint is not paginated; a section's list is bounded by its pending
 * requests (verify-only: just the minors with a pending form).
 *
 * With `coordinatorQueue` the default view is "all my sections": the aggregate
 * consent queue (paginated by offset). Its section summary does NOT filter the
 * loaded page client-side (that would hide forms on other pages); a chip
 * switches the picker to that section's own list instead.
 */

export function MembershipRequestsClientPage({
  sections,
  mode = "approve",
  coordinatorQueue = false,
  searchable = false,
}: MembershipRequestsClientPageProps) {
  const t = useTranslations("membership");
  const tQueue = useTranslations("membership.queue");
  const tFinding = useTranslations("queues.kit.finding");
  // Sections arrive with the pending ones first (`withPendingSections`), so the
  // first one is where the sidebar badge points.
  const [view, setView] = useState<number | typeof ALL_SECTIONS>(
    coordinatorQueue ? ALL_SECTIONS : (sections[0]?.club_section_id ?? 0),
  );
  const showQueue = coordinatorQueue && view === ALL_SECTIONS;
  const selectedSectionId = view === ALL_SECTIONS ? 0 : view;

  // Per section: a coordinator-only section is verify-only even when the
  // viewer holds club_members:approve through their own club elsewhere.
  const sectionMode: MembershipReviewMode =
    sections.find((section) => section.club_section_id === selectedSectionId)?.mode ?? mode;

  const selectedLabel = sections.find((section) => section.club_section_id === selectedSectionId)?.label;

  // The sidebar badge adds up every section; the list shows one.
  const elsewhere = showQueue
    ? []
    : sections.filter((section) => section.pending && section.club_section_id !== selectedSectionId);
  const elsewhereCount = elsewhere.reduce((sum, section) => sum + (section.pending ?? 0), 0);

  const {
    data: requests = [],
    isFetching: isLoading,
    error: queryError,
    refetch,
  } = useQuery<MembershipRequest[], Error>({
    queryKey: ["membership", "requests", selectedSectionId],
    queryFn: () => listMembershipRequestsFromClient(selectedSectionId),
    enabled: !showQueue && selectedSectionId > 0,
    staleTime: 60_000,
  });

  const loadError = (() => {
    if (!queryError) return null;
    // Section left the coordinator's scope (assignment ended or changed).
    if (getConsentErrorCode(queryError) === "GUARD_CLUB_SCOPE_REQUIRED") {
      return t("client.load_error_scope");
    }
    if (
      queryError instanceof ApiError &&
      (queryError.status === 403 || queryError.status === 401)
    ) {
      return t("client.load_error_permission");
    }
    return queryError instanceof ApiError
      ? queryError.message
      : t("client.load_error_generic");
  })();

  const failure = !showQueue && !isLoading && queryError ? errorStateFromError(queryError) : null;

  return (
    <div className="space-y-4">
      {/* Filters in one row */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full space-y-1.5 sm:max-w-md">
          <Label htmlFor="section-select" className="text-xs text-muted-foreground">
            {t("client.section_label")}
          </Label>
          {searchable ? (
            <SectionSearchSelect
              id="section-select"
              value={view}
              options={sections}
              allLabel={coordinatorQueue ? tQueue("all_sections") : undefined}
              placeholder={t("client.section_placeholder")}
              onChange={setView}
            />
          ) : (
            <Select
              value={String(view)}
              onValueChange={(value) => setView(value === ALL_SECTIONS ? ALL_SECTIONS : Number(value))}
            >
              <SelectTrigger id="section-select" className="w-full">
                <SelectValue placeholder={t("client.section_placeholder")} />
              </SelectTrigger>
              <SelectContent>
                {coordinatorQueue && (
                  <SelectItem value={ALL_SECTIONS}>{tQueue("all_sections")}</SelectItem>
                )}
                {sections.map((section) => (
                  <SelectItem
                    key={section.club_section_id}
                    value={String(section.club_section_id)}
                  >
                    <span className="truncate">{section.label}</span>
                    {section.pending ? (
                      <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">
                        {tFinding("pending", { count: section.pending })}
                      </span>
                    ) : null}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      {elsewhere.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {t("client.pending_elsewhere", { count: elsewhereCount })}
          {elsewhere.map((section) => (
            <Button
              key={section.club_section_id}
              type="button"
              variant="link"
              size="sm"
              className="h-auto p-0"
              onClick={() => setView(section.club_section_id)}
            >
              {section.label} ({section.pending})
            </Button>
          ))}
        </p>
      )}

      {/* Aggregate queue: all the coordinator's sections */}
      {showQueue && <CoordinatorConsentQueue onSelectSection={setView} />}

      {/* Loading state */}
      {!showQueue && isLoading && (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 rounded-xl bg-card p-4 shadow-card">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="ml-auto h-8 w-16" />
            </div>
          ))}
        </div>
      )}

      {/* Error state: inside the table frame, never an empty list */}
      {failure && loadError && (
        <DataTableShell>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                  {t("table.col_member")}
                </TableHead>
                <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                  {t("table.col_role")}
                </TableHead>
                <TableHead className="h-9 px-3 text-xs font-medium text-muted-foreground">
                  {t("table.col_requested")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <ErrorStateTableRow
                colSpan={3}
                kind={failure.kind}
                icon={UserPlus}
                description={loadError}
                {...(failure.detail ? { detail: failure.detail } : {})}
                onRetry={() => void refetch()}
              />
            </TableBody>
          </Table>
        </DataTableShell>
      )}

      {/* Table */}
      {!showQueue && !isLoading && !loadError && selectedSectionId > 0 && (
        <PendingMembersTable
          key={selectedSectionId}
          clubSectionId={selectedSectionId}
          initialRequests={requests}
          mode={sectionMode}
          {...(selectedLabel ? { sectionLabel: selectedLabel } : {})}
        />
      )}
    </div>
  );
}
