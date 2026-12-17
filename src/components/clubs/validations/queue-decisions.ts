import { approveEvidence, rejectEvidence } from "@/lib/api/evidence-review";
import {
  approveHonorInstructorProposal,
  rejectHonorInstructorProposal,
} from "@/lib/api/honor-instructor-proposals";

import type { PendingRow } from "./queue-model";

/**
 * Honors and class requirements are decided through `/evidence-review/:type/:id`
 * (one queue, with their files); instructor proposals through their own endpoints.
 */
export async function approveRow(row: PendingRow): Promise<void> {
  if (row.kind === "proposal") {
    await approveHonorInstructorProposal(row.item.proposal_id);
    return;
  }
  await approveEvidence(row.kind, row.item.id);
}

export async function rejectRow(row: PendingRow, reason: string): Promise<void> {
  if (row.kind === "proposal") {
    await rejectHonorInstructorProposal(row.item.proposal_id, { reason });
    return;
  }
  await rejectEvidence(row.kind, row.item.id, reason);
}
