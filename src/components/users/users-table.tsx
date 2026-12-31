import Link from "next/link";
import { Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { UserAvatar } from "@/components/users/user-avatar";
import { UserStatusMark } from "@/components/users/user-status";
import { UsersListRowActions } from "@/components/users/users-list-row-actions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import type { AdminUser } from "@/lib/api/admin-users";
import { DataTableShell } from "@/components/shared/data-table-shell";
import { LogoMark } from "@/components/clubs/detail/logo-mark";
import { ErrorStateTableRow, type ErrorStateProps } from "@/components/shared/error-state";
import { RowActionsHead } from "@/components/shared/row-actions";
import { buildRoleTranslator, type RoleTranslator } from "@/lib/auth/role-labels";
import { getAdminUserDisplayName, isDeletedAccountUser } from "@/lib/admin-users/display";
import { getFormatDate } from "@/lib/format-locale";
import { resolveClassLogoSrc } from "@/lib/classes/class-logo";
import { resolveClubTypeLogoSrc } from "@/lib/clubs/section-logo";
import { positionOf, systemRolesOf } from "@/lib/users/list-columns";
import { resolveUserContact } from "@/lib/users/contact";
import { resolveUserStatus } from "@/lib/users/status";

type UsersTranslations = Awaited<ReturnType<typeof getTranslations<"users">>>;
type ListTranslations = Awaited<ReturnType<typeof getTranslations<"people.users.list">>>;

export type UsersTableError = Pick<ErrorStateProps, "kind" | "detail">;

interface UsersTableProps {
  users: AdminUser[];
  /** The viewer's own id: the row of the viewer never offers deactivation. */
  currentUserId?: string | null;
  /** A failed load replaces the rows, inside the same frame (never an empty table). */
  error?: UsersTableError | null;
}

/**
 * One current state per row. The list endpoint carries `active` and the
 * post-registration steps; it does not carry `invitation_pending` nor
 * guardianships, so those two states only exist on the profile.
 */
function statusOfRow(user: AdminUser) {
  return resolveUserStatus({ active: user.active, postRegistration: user.post_registration });
}

/**
 * Second line of the user cell: the email, or, for a minor or family profile
 * without one, the chip that says whose account they use (never a dash). The
 * guardian's name and phone are not in the list payload; the profile has them.
 */
function ContactLine({ user, anonymized }: { user: AdminUser; anonymized: string }) {
  const tList = useTranslations("people.users.list");
  if (isDeletedAccountUser(user)) {
    return <p className="truncate text-muted-foreground text-xs">{anonymized}</p>;
  }
  const contact = resolveUserContact(user.email);
  if (contact.kind === "email") {
    return (
      <p className="truncate text-muted-foreground text-xs" title={contact.email}>
        {contact.email}
      </p>
    );
  }
  return (
    <StatusBadge
      intent="neutral"
      size="xs"
      icon={Users}
      label={tList("noEmailChip")}
      className="mt-0.5 max-w-full"
    />
  );
}

/** Club and section of the main assignment; falls back to where the person is placed. */
function ClubCell({ user }: { user: AdminUser }) {
  const tList = useTranslations("people.users.list");
  const assignment = user.club_assignments?.[0];
  if (assignment?.club_name) {
    const logoSrc = assignment.section_name
      ? resolveClubTypeLogoSrc({ name: assignment.section_name })
      : null;
    return (
      <div className="flex min-w-0 items-center gap-2.5">
        {logoSrc ? <LogoMark src={logoSrc} size={22} /> : null}
        <div className="min-w-0">
          <p className="truncate font-medium text-sm">{assignment.club_name}</p>
          <p className="truncate text-muted-foreground text-xs">
            {assignment.section_name ?? tList("noSection")}
          </p>
        </div>
      </div>
    );
  }
  const place = user.local_field?.name ?? user.union?.name;
  return place ? (
    <div className="min-w-0">
      <p className="truncate text-sm">{place}</p>
      <p className="truncate text-muted-foreground text-xs">{tList("noClub")}</p>
    </div>
  ) : (
    <span className="text-muted-foreground text-xs">{tList("noClub")}</span>
  );
}

/** Office of the main assignment, else the current class with its logo, else a dash. */
function PositionCell({ user, translateRole }: { user: AdminUser; translateRole: RoleTranslator }) {
  const position = positionOf(user);
  if (!position) {
    return <span className="text-muted-foreground text-sm">—</span>;
  }
  if (position.kind === "office") {
    return <span className="truncate font-medium text-sm">{translateRole(position.role)}</span>;
  }
  const logoSrc = resolveClassLogoSrc(position.assetCode, position.name);
  return (
    <span className="flex min-w-0 items-center gap-2 text-sm">
      {logoSrc ? <LogoMark src={logoSrc} size={18} /> : null}
      <span className="truncate">{position.name}</span>
    </span>
  );
}

/** System roles as quiet tags; a dash when the person holds none. */
function SystemRolesCell({ user, translateRole }: { user: AdminUser; translateRole: RoleTranslator }) {
  const roles = systemRolesOf(user);
  if (roles.length === 0) {
    return <span className="text-muted-foreground text-sm">—</span>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {roles.map((role) => (
        <StatusBadge key={role} intent="neutral" size="xs" label={translateRole(role)} />
      ))}
    </div>
  );
}

export async function UsersTable({
  users,
  currentUserId = null,
  error = null,
}: UsersTableProps) {
  const t = await getTranslations("users");
  const tList = await getTranslations("people.users.list");
  const tRoles = await getTranslations("roles");
  const translateRole = buildRoleTranslator(tRoles);
  const formatDate = await getFormatDate();

  if (error) {
    return (
      <DataTableShell>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-6">{t("list.columns.user")}</TableHead>
              <TableHead className="hidden md:table-cell">{t("list.columns.club")}</TableHead>
              <TableHead className="hidden lg:table-cell">{t("list.columns.position")}</TableHead>
              <TableHead className="hidden md:table-cell">{t("list.columns.roles")}</TableHead>
              <TableHead className="hidden md:table-cell">{t("list.columns.status")}</TableHead>
              <TableHead className="hidden md:table-cell">{t("list.columns.registrationDate")}</TableHead>
              <RowActionsHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            <ErrorStateTableRow
              colSpan={7}
              kind={error.kind}
              detail={error.detail}
              icon={Users}
              retry
              {...(error.kind === "error"
                ? { title: tList("error.title"), description: tList("error.description") }
                : {})}
            />
          </TableBody>
        </Table>
      </DataTableShell>
    );
  }

  return (
    <>
      {/* Desktop: dense office table */}
      <div className="@container hidden md:block">
        <DataTableShell>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">{t("list.columns.user")}</TableHead>
                <TableHead>{t("list.columns.club")}</TableHead>
                <TableHead className="hidden @5xl:table-cell">{t("list.columns.position")}</TableHead>
                <TableHead className="hidden @4xl:table-cell">{t("list.columns.roles")}</TableHead>
                <TableHead>{t("list.columns.status")}</TableHead>
                <TableHead className="hidden @7xl:table-cell">{t("list.columns.registrationDate")}</TableHead>
                <RowActionsHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => {
                const fullName = getAdminUserDisplayName(user, { deletedAccount: t("list.deletedAccount") });

                return (
                  <TableRow key={user.user_id}>
                    <TableCell className="pl-6">
                      <div className="flex items-center gap-3">
                        <UserAvatar src={user.user_image} name={fullName} email={user.email} size={32} />
                        <div className="min-w-0 max-w-[260px]">
                          <Link
                            prefetch={false}
                            href={`/dashboard/users/${user.user_id}`}
                            className="block truncate font-medium text-sm hover:underline"
                          >
                            {fullName}
                          </Link>
                          <ContactLine user={user} anonymized={t("list.anonymizedAccount")} />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[220px]">
                      <ClubCell user={user} />
                    </TableCell>
                    <TableCell className="hidden max-w-[180px] @5xl:table-cell">
                      <PositionCell user={user} translateRole={translateRole} />
                    </TableCell>
                    <TableCell className="hidden max-w-[220px] whitespace-normal @4xl:table-cell">
                      <SystemRolesCell user={user} translateRole={translateRole} />
                    </TableCell>
                    <TableCell>
                      <UserStatusMark status={statusOfRow(user)} />
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground text-xs tabular-nums @7xl:table-cell">
                      {user.created_at ? formatDate(user.created_at) : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <RowMenu user={user} name={fullName} currentUserId={currentUserId} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </DataTableShell>
      </div>

      {/* Mobile: two-line rows */}
      <ul className="md:hidden" aria-label={t("list.ariaLabel")}>
        {users.map((user) => (
          <li key={user.user_id}>
            <MobileRow
              user={user}
              t={t}
              tList={tList}
              translateRole={translateRole}
              date={user.created_at ? formatDate(user.created_at) : "—"}
              currentUserId={currentUserId}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

function RowMenu({
  user,
  name,
  currentUserId,
}: {
  user: AdminUser;
  name: string;
  currentUserId: string | null;
}) {
  return (
    <UsersListRowActions
      userId={user.user_id}
      name={name}
      active={user.active !== false}
      isDeleted={user.is_deleted === true}
      hasEmail={Boolean(user.email?.trim())}
      isSelf={currentUserId !== null && currentUserId === user.user_id}
      postRegistrationComplete={
        typeof user.post_registration?.complete === "boolean" ? user.post_registration.complete : null
      }
    />
  );
}

function MobileRow({
  user,
  t,
  tList,
  translateRole,
  date,
  currentUserId,
}: {
  user: AdminUser;
  t: UsersTranslations;
  tList: ListTranslations;
  translateRole: RoleTranslator;
  date: string;
  currentUserId: string | null;
}) {
  const fullName = getAdminUserDisplayName(user, { deletedAccount: t("list.deletedAccount") });
  const position = positionOf(user);
  const role =
    position?.kind === "office"
      ? translateRole(position.role)
      : position?.kind === "class"
        ? position.name
        : systemRolesOf(user).map(translateRole).join(", ") || null;
  const club = user.club_assignments?.[0]?.club_name ?? null;

  return (
    <div className="flex items-center gap-2 border-b py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link
            prefetch={false}
            href={`/dashboard/users/${user.user_id}`}
            className="truncate font-medium text-sm hover:underline"
          >
            {fullName}
          </Link>
          <UserStatusMark status={statusOfRow(user)} size="xs" />
        </div>
        <ContactLine user={user} anonymized={t("list.anonymizedAccount")} />
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-muted-foreground tabular-nums">
          {role ? <span>{role}</span> : null}
          {club ? <span>{club}</span> : null}
          <span aria-label={tList("registeredOn", { date })}>{date}</span>
        </p>
      </div>
      <RowMenu user={user} name={fullName} currentUserId={currentUserId} />
    </div>
  );
}
