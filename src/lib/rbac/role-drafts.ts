/**
 * Unsaved permission edits per role. Module-level on purpose: the drafts must
 * survive switching roles and also leaving the Roles tab for another tab of the
 * same screen and coming back, as long as the page is not reloaded.
 */
const drafts = new Map<string, Set<string>>();

export function getRoleDraft(roleId: string): ReadonlySet<string> | undefined {
  return drafts.get(roleId);
}

export function setRoleDraft(roleId: string, permissionIds: Iterable<string>): void {
  drafts.set(roleId, new Set(permissionIds));
}

export function dropRoleDraft(roleId: string): void {
  drafts.delete(roleId);
}

export function clearRoleDrafts(): void {
  drafts.clear();
}

export function roleDraftIds(): string[] {
  return [...drafts.keys()];
}
