import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { ErrorState } from "@/components/shared/error-state";
import { UrlTabs, type UrlTabItem } from "@/components/shared/url-tabs";
import { buildRoleTranslator } from "@/lib/auth/role-labels";
import { getAdminUserDisplayName, isDeletedAccountUser } from "@/lib/admin-users/display";
import { hasGuardianshipsContent } from "@/lib/admin-users/guardianships";
import { hasFamilyAccessContent } from "@/lib/admin-users/family-access";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { resolveClassLogoSrc } from "@/lib/classes/class-logo";
import { UserAccessToggles } from "@/components/users/user-access-toggles";
import { PostRegistrationTab } from "@/components/users/post-registration-tab";
import { UserRolesPanel } from "@/components/rbac/user-roles-panel";
import { UserRolesOverview } from "@/components/users/user-roles-overview";
import { UserGuardianshipsCard } from "@/components/users/user-guardianships-card";
import { UserFamilyAccessCard } from "@/components/users/user-family-access-card";
import { ContactsBlock } from "@/components/users/detail/contacts-block";
import {
  ConfidentialLocked,
  ConfidentialReveal,
} from "@/components/users/detail/confidential-reveal";
import { UserSecuritySection } from "@/components/users/detail/account-security-section";
import { HealthEditButton } from "@/components/users/detail/health-edit-dialog";
import { PersonalEditButton } from "@/components/users/detail/personal-edit-dialog";
import { UserDetailDataTab } from "@/components/users/detail/data-tab";
import { HealthBlock } from "@/components/users/detail/health-block";
import { UserHistoryTab } from "@/components/users/detail/history-tab";
import { UserDetailHonorsTab } from "@/components/users/detail/honors-tab";
import { UserDetailClassesTab } from "@/components/users/detail/classes-tab";
import { UserSummaryCells } from "@/components/users/detail/summary-cells";
import { UserProfileHeader } from "@/components/users/detail/user-header";
import {
  calculateAge,
  extractAllAssignments,
  extractAssignmentLocation,
  extractEmergencyContacts,
  extractHealthNames,
  extractPrimaryAssignment,
  formatBaptismDisplay,
  formatBloodType,
  formatDateLong,
} from "@/components/users/detail/helpers";

import {
  getAdminUserDetail,
  type AdminUserDetail,
} from "@/lib/api/admin-users";
import { ApiError } from "@/lib/api/client";
import { errorStateFromError } from "@/lib/api/error-state";
import {
  getPostRegistrationPhotoStatus,
  getPostRegistrationStatus,
} from "@/lib/api/post-registration";
import { getUserClassEnrollments } from "@/lib/api/user-formative-progress";
import {
  canManageAdministrativeCompletion,
  canViewAdministrativeCompletion,
} from "@/lib/auth/permission-utils";
import { canCapability } from "@/lib/auth/screen-catalog";
import { requireAdminUser } from "@/lib/auth/session";
import { getUserRoles, listRoles } from "@/lib/rbac/service";
import { normalizeGender } from "@/lib/users/personal-form";
import {
  hasPendingConsent,
  isFamilyProfile,
  isMinorAge,
  resolveUserContact,
} from "@/lib/users/contact";
import { pickCurrentClass } from "@/lib/users/current-class";
import {
  availableUserDetailTabs,
  legacyUserDetailTabRedirect,
  resolveUserDetailTab,
  toSectionLoad,
} from "@/lib/users/detail-model";
import { formatEcclesiasticalYearLabel } from "@/lib/users/formative-status";
import { resolveUserStatus } from "@/lib/users/status";
import { resolveUserDetailViewer } from "@/lib/users/viewer-access";
import { getFormatDate } from "@/lib/format-locale";

type Params = Promise<{ userId: string }>;
type SearchParams = Promise<{ tab?: string | string[] }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = await getTranslations("users.pages.detail");
  const { userId } = await params;
  const user = await getAdminUserDetail(userId).catch(() => null);
  const fallback = t("title");
  if (!user) return { title: fallback };
  return {
    title: getAdminUserDisplayName(user, {
      deletedAccount: t("deletedAccount"),
      fallback,
    }),
  };
}

export default async function UserDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const currentUser = await requireAdminUser();
  const [t, tp, tRoles, tNav, locale, { userId }, query] = await Promise.all([
    getTranslations("users.pages.detail"),
    getTranslations("people.userDetail"),
    getTranslations("roles"),
    getTranslations("nav.items"),
    getLocale(),
    params,
    searchParams,
  ]);

  // The profile used to have 7 tabs: old links land on the group that now holds them.
  const legacyTab = legacyUserDetailTabRedirect(query.tab);
  if (legacyTab) {
    redirect(
      legacyTab === "perfil"
        ? `/dashboard/users/${userId}`
        : `/dashboard/users/${userId}?tab=${legacyTab}`,
    );
  }

  const translateRole = buildRoleTranslator(tRoles);
  const dateLocale = locale.startsWith("es") ? "es-MX" : locale;
  const formatDate = await getFormatDate();

  const viewer = resolveUserDetailViewer(currentUser, userId);
  const canSeeAdministrativeCompletion = canViewAdministrativeCompletion(currentUser);
  const canSeeHealthData = canCapability(currentUser, "users", "health.read");
  const canSeeEmergencyContacts = canCapability(currentUser, "users", "emergency_contacts.read");
  const canUpdateAdministrativeCompletion = canManageAdministrativeCompletion(currentUser);
  // Disable / revoke need `users:update_admin` AND the sensitive
  // `guardianship:update` (the backend enforces both).
  const canManageFamilyAccess =
    viewer.canChangeActive && canCapability(currentUser, "users", "guardianship.update");

  const tabs = availableUserDetailTabs({ canSeeHistory: viewer.canSeeHistory });
  const activeTab = resolveUserDetailTab(query.tab, tabs);

  // One round trip: the user is required, the rest fails into its own block.
  // Roles and post-registration are only read for the tab that shows them.
  const onAccountTab = activeTab === "cuenta";
  const [userResult, enrollmentsResult, userRolesResult, allRolesResult, postStatusResult, photoResult] =
    await Promise.allSettled([
      getAdminUserDetail(userId),
      getUserClassEnrollments(userId),
      onAccountTab && viewer.canSeeRoles ? getUserRoles(userId) : Promise.resolve(null),
      onAccountTab && viewer.canMutateRoles ? listRoles() : Promise.resolve(null),
      onAccountTab && canSeeAdministrativeCompletion
        ? getPostRegistrationStatus(userId)
        : Promise.resolve(null),
      onAccountTab && canSeeAdministrativeCompletion
        ? getPostRegistrationPhotoStatus(userId)
        : Promise.resolve(null),
    ]);

  if (userResult.status === "rejected") {
    const error = userResult.reason;
    if (error instanceof ApiError && error.status === 404) notFound();
    const state = errorStateFromError(error);
    return state.kind === "forbidden" ? (
      <ErrorState
        kind="forbidden"
        title={t("restrictedTitle")}
        description={t("restrictedDescription")}
      />
    ) : (
      <ErrorState {...state} retry />
    );
  }
  const user: AdminUserDetail = userResult.value;

  const enrollmentsLoad = toSectionLoad(enrollmentsResult);
  const enrollments = enrollmentsLoad.ok ? enrollmentsLoad.value : null;
  const rolesLoad = toSectionLoad(userRolesResult);
  const allRolesLoad = toSectionLoad(allRolesResult);
  const postStatusLoad = toSectionLoad(postStatusResult);
  const photoLoad = toSectionLoad(photoResult);

  const fullName = getAdminUserDisplayName(user, {
    deletedAccount: t("deletedAccount"),
    fallback: t("title"),
  });

  const isActive = user.active !== false;
  const age = calculateAge(user.birthday);
  const familyProfile = isFamilyProfile(user.guardianships);
  // The security rows depend on who the target is (tier, family profile), which
  // is only known once the user is loaded.
  const { security: accountSecurity } = resolveUserDetailViewer(currentUser, userId, {
    globalRoles: user.global_roles ?? [],
    familyProfile,
  });
  const consentPending = hasPendingConsent(user.guardianships);
  // A deleted account keeps a placeholder address: never show it as a contact.
  const deletedAccount = isDeletedAccountUser(user);
  const contact = resolveUserContact(deletedAccount ? null : user.email, user.guardianships);
  const status = resolveUserStatus({
    active: user.active,
    invitationPending: user.invitation_pending,
    postRegistration: user.post_registration,
    consentPending,
  });

  const primaryAssignment = extractPrimaryAssignment(user.club_assignments, translateRole);
  const assignments = extractAllAssignments(user.club_assignments, translateRole);
  const { districtName, churchName } = extractAssignmentLocation(user.club_assignments);
  const emergencyContacts = extractEmergencyContacts(user.emergency_contacts ?? undefined);
  const current = pickCurrentClass(user.current_enrollment, enrollments);

  // ── Tabs ────────────────────────────────────────────────────────────────
  const tabLabels = {
    perfil: tp("tabs.perfil"),
    formacion: tp("tabs.formacion"),
    cuenta: tp("tabs.cuenta"),
    historial: tp("tabs.historial"),
  } as const;
  const tabItems: UrlTabItem[] = tabs.map((tab) => ({
    value: tab,
    label: tabLabels[tab],
    ...(tab === "perfil" && consentPending ? { alertLabel: tp("tabs.consentPending") } : {}),
  }));

  // ── Tab content ─────────────────────────────────────────────────────────
  const gender = normalizeGender(user.gender);
  const genderValue = gender === "" ? user.gender : tp(`personalEdit.gender${gender}`);
  const baptismValue = formatBaptismDisplay(
    user.baptism,
    user.baptism_date,
    {
      yes: t("sidebar.yes"),
      no: t("fields.baptismNo"),
      yesWithDate: (date) => t("fields.baptismYes", { date }),
    },
    dateLocale,
  );
  const emailValue = deletedAccount
    ? t("anonymizedAccount")
    : (user.email ?? (familyProfile ? tp("profile.noEmailFamily") : tp("profile.noEmail")));

  let content: ReactNode = null;
  switch (activeTab) {
    case "perfil":
      content = (
        <div className="flex flex-col gap-7">
          <UserDetailDataTab
            groups={[
              {
                title: t("sections.fullDataTitle"),
                action: viewer.canEditProfile ? (
                  <PersonalEditButton
                    userId={user.user_id}
                    fullName={fullName}
                    familyProfile={familyProfile}
                    person={{
                      name: user.name,
                      paternalLastName: user.paternal_last_name,
                      maternalLastName: user.maternal_last_name,
                      birthday: user.birthday,
                      gender: user.gender,
                      baptism: user.baptism,
                      baptismDate: user.baptism_date,
                    }}
                  />
                ) : null,
                fields: [
                  { k: t("fields.name"), v: user.name },
                  { k: t("fields.paternalLastName"), v: user.paternal_last_name },
                  { k: t("fields.maternalLastName"), v: user.maternal_last_name },
                  { k: t("fields.email"), v: emailValue, muted: user.email == null || deletedAccount },
                  { k: t("fields.birthday"), v: formatDateLong(user.birthday, dateLocale) },
                  { k: t("fields.gender"), v: genderValue },
                  { k: t("fields.baptism"), v: baptismValue },
                  {
                    k: t("fields.internalId"),
                    v: <code className="font-mono text-xs">{user.user_id}</code>,
                  },
                ],
              },
              {
                title: t("sections.locationTitle"),
                fields: [
                  { k: t("fields.country"), v: user.country?.name },
                  { k: t("fields.union"), v: user.union?.name },
                  { k: t("fields.localField"), v: user.local_field?.name },
                  { k: t("fields.district"), v: districtName, muted: districtName == null },
                  { k: t("fields.church"), v: churchName, muted: churchName == null },
                  {
                    k: t("fields.registrationDate"),
                    v: formatDateLong(user.created_at, dateLocale),
                  },
                  {
                    k: t("fields.lastUpdate"),
                    v: formatDateLong(user.updated_at ?? user.modified_at, dateLocale),
                  },
                ],
              },
            ]}
          />

          {canSeeHealthData || canSeeEmergencyContacts ? (
            <ConfidentialReveal
              title={tp("profile.healthTitle")}
              hiddenText={tp("profile.healthHidden")}
            >
              <div className="space-y-6">
                {canSeeHealthData ? (
                  <HealthBlock
                    num=""
                    title={t("sections.healthBlockTitle")}
                    emptyMessage={t("sections.healthEmpty")}
                    bloodLabel={t("fields.bloodType")}
                    bloodValue={formatBloodType(user.health?.blood, t("fields.bloodUnspecified"))}
                    allergiesLabel={t("fields.allergies")}
                    diseasesLabel={t("fields.diseases")}
                    medicinesLabel={t("fields.medicines")}
                    allergies={extractHealthNames(user.health?.allergies)}
                    diseases={extractHealthNames(user.health?.diseases)}
                    medicines={extractHealthNames(user.health?.medicines)}
                    hasPayload={user.health != null}
                    action={
                      viewer.canEditHealth ? (
                        <HealthEditButton
                          userId={user.user_id}
                          fullName={fullName}
                          bloodType={user.health?.blood ?? user.blood}
                        />
                      ) : null
                    }
                  />
                ) : null}
                {canSeeEmergencyContacts ? (
                  <ContactsBlock
                    num=""
                    title={t("sections.contactsTitle")}
                    hasPayload={user.emergency_contacts != null}
                    contacts={emergencyContacts}
                    principalLabel={t("contacts.principal")}
                    callLabel={t("contacts.call")}
                    emptyMessage={t("sections.contactsEmpty")}
                    missingPayloadMessage={t("sections.contactsMissingPayload")}
                  />
                ) : null}
              </div>
            </ConfidentialReveal>
          ) : (
            <ConfidentialLocked
              title={tp("profile.healthTitle")}
              text={tp("profile.healthLocked")}
            />
          )}

          {hasGuardianshipsContent(user.guardianships) ? (
            <UserGuardianshipsCard userId={user.user_id} guardianships={user.guardianships} />
          ) : null}
        </div>
      );
      break;
    case "formacion":
      content = (
        <div className="flex flex-col gap-7">
          <UserRolesOverview clubSections={assignments} />
          <UserDetailClassesTab
            userId={userId}
            locale={dateLocale}
            clubAssignments={user.club_assignments}
            enrollments={enrollments}
          />
          <UserDetailHonorsTab userId={userId} locale={dateLocale} />
        </div>
      );
      break;
    case "cuenta":
      content = (
        <div className="flex flex-col gap-7">
          <UserAccessToggles
            userId={user.user_id}
            fullName={fullName}
            active={isActive}
            canManage={viewer.canChangeActive}
          />

          <UserSecuritySection
            userId={user.user_id}
            fullName={fullName}
            hasPanelAccess={user.access_panel === true}
            signInMethods={user.sign_in_methods}
            access={accountSecurity}
          />

          {canSeeAdministrativeCompletion ? (
            postStatusLoad.ok && postStatusLoad.value ? (
              <PostRegistrationTab
                userId={userId}
                status={postStatusLoad.value}
                photoStatus={photoLoad.ok ? photoLoad.value : null}
                canOverride={canUpdateAdministrativeCompletion}
                invitationPending={user.invitation_pending === true && Boolean(user.email)}
                canResendInvitation={viewer.canResendInvitation}
              />
            ) : (
              <ErrorState
                {...errorStateFromError(postStatusLoad.ok ? undefined : postStatusLoad.error)}
                title={tp("errors.postRegistrationTitle")}
                description={tp("errors.postRegistrationDescription")}
                retry
              />
            )
          ) : null}

          {/* Viewers without roles:read (territory roles) do not get the group at all. */}
          {viewer.canSeeRoles ? (
            rolesLoad.ok && rolesLoad.value && (allRolesLoad.ok || !viewer.canMutateRoles) ? (
              <UserRolesPanel
                userId={userId}
                initialUserRoles={rolesLoad.value}
                allRoles={allRolesLoad.ok && allRolesLoad.value ? allRolesLoad.value : []}
              />
            ) : (
              <ErrorState
                {...errorStateFromError(
                  !rolesLoad.ok ? rolesLoad.error : !allRolesLoad.ok ? allRolesLoad.error : undefined,
                )}
                title={tp("errors.rolesTitle")}
                description={tp("errors.rolesDescription")}
                retry
              />
            )
          ) : null}

          {hasFamilyAccessContent(user.family_access) ? (
            <UserFamilyAccessCard
              userId={user.user_id}
              familyAccess={user.family_access}
              canManage={canManageFamilyAccess}
            />
          ) : null}
        </div>
      );
      break;
    case "historial":
      content = <UserHistoryTab userId={userId} />;
      break;
  }

  return (
    <div className="space-y-5">
      <UserProfileHeader
        userId={user.user_id}
        fullName={fullName}
        usersLabel={tNav("users")}
        imageSrc={user.user_image}
        age={age}
        isMinor={isMinorAge(age)}
        isFamilyProfile={familyProfile}
        status={status}
        active={isActive}
        canChangeActive={viewer.canChangeActive}
        canResendInvitation={
          user.invitation_pending === true && Boolean(user.email) && viewer.canResendInvitation
        }
      />

      <UserSummaryCells
        club={
          primaryAssignment
            ? {
                clubName: primaryAssignment.clubName,
                sectionName: primaryAssignment.sectionName,
                roleName: primaryAssignment.roleName,
                logoSrc: resolveClubTypeLogoSrc({ name: primaryAssignment.sectionName }),
              }
            : null
        }
        currentClass={
          current
            ? {
                name: current.className,
                logoSrc: resolveClassLogoSrc(current.assetCode, current.className),
                yearLabel: current.year
                  ? formatEcclesiasticalYearLabel(current.year, dateLocale)
                  : null,
                status: current.status,
              }
            : null
        }
        status={status}
        isFamilyProfile={familyProfile}
        registeredOn={user.created_at ? formatDate(user.created_at) : null}
        contact={contact}
      />

      <UrlTabs tabs={tabItems} defaultValue="perfil" ariaLabel={tp("tabsLabel")} />

      <div className="min-w-0 max-w-[1040px]" role="tabpanel">
        {content}
      </div>
    </div>
  );
}
