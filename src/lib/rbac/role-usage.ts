/** Users list filtered by role (the list reads `?role=<role_name>`). */
export function roleUsersHref(roleName: string): string {
  return `/dashboard/users?role=${encodeURIComponent(roleName)}`;
}
