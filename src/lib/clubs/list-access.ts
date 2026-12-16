/**
 * What the header of the clubs list offers each viewer (roles.md, «Clubes»):
 * only `clubs:create` creates and imports. The local field role never creates
 * but runs the club, so it sees the buttons disabled with the reason; the
 * read-only roles (union, division, coordinator, pastor) do not see them.
 */
export type ListActionAccess = "enabled" | "locked" | "hidden";

export type ReadOnlyKind = "union" | "division" | "coordinator" | "pastor";

export type ClubsListAccess = {
  create: ListActionAccess;
  bulkImport: ListActionAccess;
  /** Which read-only note the viewer sees; `null` for those who can act. */
  readOnly: ReadOnlyKind | null;
};

export function resolveClubsListAccess(input: {
  canCreate: boolean;
  canBulkImport: boolean;
  territoryLevel: "all" | "division" | "union" | "local_field";
  /**
   * `meta.sections_scope === "covered"`: a non-territorial reader (coordinator, pastor, club role).
   * The pastor is told apart first, so `covered` here means coordinator only after `pastorOnly`.
   */
  coveredSections: boolean;
  pastorOnly: boolean;
}): ClubsListAccess {
  const { canCreate, canBulkImport, territoryLevel } = input;
  const locked = territoryLevel === "local_field";
  const access = (allowed: boolean): ListActionAccess =>
    allowed ? "enabled" : locked ? "locked" : "hidden";

  const create = access(canCreate);
  const bulkImport = access(canBulkImport);

  let readOnly: ReadOnlyKind | null = null;
  if (create === "hidden" && bulkImport === "hidden") {
    if (input.pastorOnly) readOnly = "pastor";
    else if (input.coveredSections) readOnly = "coordinator";
    else if (territoryLevel === "union") readOnly = "union";
    else if (territoryLevel === "division") readOnly = "division";
  }

  return { create, bulkImport, readOnly };
}
