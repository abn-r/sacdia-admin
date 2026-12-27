import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState } from "@/components/shared/error-state";
import { EmptyState } from "@/components/shared/empty-state";
import { MembershipRequestsClientPage } from "@/components/membership/membership-requests-client-page";
import {
  loadReviewSectionOptions,
  resolveClubGrantSections,
  withPendingSections,
} from "@/lib/membership/section-options";
import { fetchMembershipPendingSections } from "@/lib/api/review-queues";
import { resolveMembershipReviewMode } from "@/lib/auth/membership-review-mode";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";

export async function generateMetadata(): Promise<Metadata> {
  const mode = resolveMembershipReviewMode(await requireAdminUser());
  const t = await getTranslations("requests");
  return { title: t(`${mode === "verify-only" ? "pageConsentVerify" : "pageMembership"}.title`) };
}

export default async function MembershipRequestsPage() {
  const user = await requireAdminUser();
  // approve: club_members:approve. verify-only: consent:verify alone (coordinators).
  // The dashboard layout already gates the route; this is the fail-closed backstop.
  const mode = resolveMembershipReviewMode(user);
  if (!mode) redirect("/dashboard");

  const t = await getTranslations("requests");
  // Picker sources: the viewer's own club grants (approve / consent:verify) and, for
  // a reviewer who may also be a coordinator, their assigned sections (verify-only).
  // Pending per section (the sidebar badge, broken down) orders the picker and
  // picks the section the page opens on. Optional: without it the picker keeps
  // its own order.
  const [result, pending] = await Promise.all([
    loadReviewSectionOptions(mode, {
      clubGrants: resolveClubGrantSections(user),
      includeCoordinatorScope: canCapability(user, "requests-membership", "verify_consent"),
    }),
    fetchMembershipPendingSections().catch(() => []),
  ]);
  const sections = result.available
    ? withPendingSections(result.sections, pending, { addMissing: result.searchable })
    : result.sections;
  const header = mode === "verify-only" ? "pageConsentVerify" : "pageMembership";

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(`${header}.title`)}
        description={t(`${header}.description`)}
      />

      {!result.available && (
        <ErrorState
          icon={UserPlus}
          description={result.error ?? t(`${header}.errorLoad`)}
          retry
        />
      )}

      {result.available && sections.length === 0 && (
        <EmptyState
          icon={UserPlus}
          title={t(`${header}.emptyTitle`)}
          description={t(`${header}.emptyDescription`)}
        />
      )}

      {result.available && sections.length > 0 && (
        <MembershipRequestsClientPage
          sections={sections}
          mode={mode}
          coordinatorQueue={result.coordinatorQueue}
          searchable={result.searchable}
        />
      )}
    </div>
  );
}
