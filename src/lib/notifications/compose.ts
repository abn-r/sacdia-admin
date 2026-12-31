import type {
  NotificationAudience,
  NotificationAudiencePreview,
  NotificationDestinationLevel,
  NotificationPerson,
  NotificationSendDetail,
  NotificationTerritoryLevel,
} from "@/lib/api/notifications";
import { NOTIFICATION_AUDIENCES } from "@/lib/api/notifications";

/*
 * Pure rules of «Nueva notificación» (contract §5.3): one sheet, three
 * destinations. Kept out of the client module so tests and server pages share it.
 */

export const TITLE_MAX = 120;
export const BODY_MAX = 500;
/** Past this the inbox shows two lines and the rest on open. */
export const BODY_PREVIEW_CLAMP = 140;

export type ComposeKind = "user" | "territory_role" | "all";

export type ComposePermissions = { user: boolean; territory_role: boolean; all: boolean };

export function allowedComposeKinds(permissions: ComposePermissions): ComposeKind[] {
  const out: ComposeKind[] = [];
  if (permissions.user) out.push("user");
  if (permissions.territory_role) out.push("territory_role");
  if (permissions.all) out.push("all");
  return out;
}

export function canComposeAny(permissions: ComposePermissions): boolean {
  return allowedComposeKinds(permissions).length > 0;
}

/** A node chosen in the cascading «Territorio» selects. */
export type TerritoryStep = { level: NotificationDestinationLevel; id: number | null; name: string };

export type ComposeDraft = {
  kind: ComposeKind;
  person: NotificationPerson | null;
  /** Chain from the viewer's anchor down to the chosen node. */
  territory: TerritoryStep[];
  clubTypeId: number | null;
  audience: NotificationAudience;
  title: string;
  body: string;
};

export function emptyDraft(kinds: readonly ComposeKind[]): ComposeDraft {
  return {
    kind: kinds.includes("territory_role") ? "territory_role" : (kinds[0] ?? "user"),
    person: null,
    territory: [],
    clubTypeId: null,
    audience: "membership",
    title: "",
    body: "",
  };
}

const SENDABLE_LEVELS = new Set<NotificationDestinationLevel>(["division", "union", "local_field", "club"]);

/**
 * The node a «Por territorio y rol» send targets: the deepest chosen step.
 * `system` is not a territory send (that is «Todos»), so it yields null.
 */
export function territoryTarget(
  steps: readonly TerritoryStep[],
): { level: NotificationTerritoryLevel; id: number } | null {
  const last = steps[steps.length - 1];
  if (!last || last.id === null || !SENDABLE_LEVELS.has(last.level)) return null;
  return { level: last.level as NotificationTerritoryLevel, id: last.id };
}

/** Keeps the chosen audience when it still reaches someone, else the first one that does. */
export function pickAudience(
  current: NotificationAudience,
  counts: NotificationAudiencePreview["by_audience"],
): NotificationAudience {
  if (!counts) return current;
  if ((counts[current] ?? 0) > 0) return current;
  return NOTIFICATION_AUDIENCES.find((audience) => (counts[audience] ?? 0) > 0) ?? current;
}

export type ComposeErrors = Partial<Record<"person" | "territory" | "title" | "body", true>>;

export function validateDraft(draft: ComposeDraft): ComposeErrors {
  const errors: ComposeErrors = {};
  if (draft.kind === "user" && !draft.person) errors.person = true;
  if (draft.kind === "territory_role" && !territoryTarget(draft.territory)) errors.territory = true;
  if (!draft.title.trim()) errors.title = true;
  if (!draft.body.trim()) errors.body = true;
  return errors;
}

/** `…/d:1/u:3/lf:7/c:12/s:30` → the levels and ids it names, top first. */
export function parseDestPath(
  path: string | null | undefined,
): Array<{ level: NotificationDestinationLevel | "club_section"; id: number }> {
  if (!path) return [];
  const LEVEL: Record<string, NotificationDestinationLevel | "club_section"> = {
    d: "division",
    u: "union",
    lf: "local_field",
    c: "club",
    s: "club_section",
  };
  const out: Array<{ level: NotificationDestinationLevel | "club_section"; id: number }> = [];
  for (const segment of path.split("/")) {
    const match = /^([a-z]+):(\d+)$/.exec(segment);
    if (!match) continue;
    const level = LEVEL[match[1]!];
    const id = Number(match[2]);
    if (level && id > 0) out.push({ level, id });
  }
  return out;
}

/** What «Duplicar como nueva» carries into the sheet (`?from=<logId>`). */
export type ComposePrefill = {
  kind: ComposeKind | null;
  title: string;
  body: string;
  audience: NotificationAudience | null;
  clubTypeId: number | null;
  /** Territory chain from the root of the path, down to a club at most. */
  path: Array<{ level: NotificationDestinationLevel; id: number }>;
  person: { user_id: string | null; name: string } | null;
};

export function prefillFromSend(detail: NotificationSendDetail): ComposePrefill {
  const { dest } = detail;
  const kind: ComposeKind | null =
    dest.kind === "user" ? "user" : dest.kind === "all" ? "all" : dest.kind === "territory_role" ? "territory_role" : null;
  const path = parseDestPath(dest.path).filter(
    (step): step is { level: NotificationDestinationLevel; id: number } => step.level !== "club_section",
  );
  return {
    kind,
    title: detail.title.slice(0, TITLE_MAX),
    body: detail.body.slice(0, BODY_MAX),
    audience: dest.audience,
    clubTypeId: dest.club_type?.id ?? null,
    path: kind === "territory_role" ? path : [],
    person: kind === "user" ? { user_id: dest.user_id ?? null, name: dest.name } : null,
  };
}

/** Reach line figures for the chosen destination (null = not known yet). */
export function reachOf(
  draft: Pick<ComposeDraft, "kind" | "person">,
  preview: NotificationAudiencePreview | null,
): { people: number; withApp: number; inboxOnly: number } | null {
  if (draft.kind === "user") {
    if (!draft.person) return null;
    return draft.person.has_app
      ? { people: 1, withApp: 1, inboxOnly: 0 }
      : { people: 1, withApp: 0, inboxOnly: 1 };
  }
  if (!preview) return null;
  return { people: preview.people, withApp: preview.with_app, inboxOnly: preview.inbox_only };
}
