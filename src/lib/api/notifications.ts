import { apiRequest } from "@/lib/api/client";
import { unwrapApiData } from "@/lib/api/unwrap";

/*
 * Notificaciones V2 (contract §3.3–§3.5). Every response shape the panel reads
 * lives here, so reconciling with the backend is one file.
 */

// ─── Shared shapes ───────────────────────────────────────────────────────────

/** Where a manual send went. `club_section` = sends made from the app by a club. */
export type NotificationDestKind = "user" | "territory_role" | "all" | "club_section";

export type NotificationAudience = "membership" | "board" | "counselors" | "parents";

export const NOTIFICATION_AUDIENCES: readonly NotificationAudience[] = [
  "membership",
  "board",
  "counselors",
  "parents",
];

/** Levels of a destination node (`dest_level`). */
export type NotificationDestLevel =
  | "system"
  | "division"
  | "union"
  | "local_field"
  | "club"
  | "club_section"
  | "user";

export type NotificationDest = {
  kind: NotificationDestKind;
  level: string;
  path: string | null;
  /** Node name, or the person's name for `user`. */
  name: string;
  /** Parent chain, e.g. «Unión Cordillera». */
  context: string | null;
  audience: NotificationAudience | null;
  club_type: { id: number; name: string } | null;
  /**
   * Recipient of a `user` send. Not in the contract's `Dest` (§3.3); read when
   * the backend sends it so «Duplicar como nueva» can preselect the person.
   */
  user_id?: string | null;
};

export type NotificationPersonRef = { user_id: string; name: string };

export type NotificationViewerTier = "all" | "division" | "union" | "local_field";

export type NotificationViewer = {
  tier: NotificationViewerTier;
  territory: { level: string; id: number | null; name: string; path: string };
  can_send: { user: boolean; territory_role: boolean; all: boolean };
};

// ─── GET /admin/notifications/sends ──────────────────────────────────────────

export type NotificationOrigin = "manual" | "auto" | "all";
export type NotificationDestFilter = "user" | "territory_role" | "all" | "club_section";
export type NotificationDaysWindow = 7 | 30 | 90 | 0;

export type ManualSendRow = {
  kind: "manual";
  log_id: number;
  created_at: string;
  title: string;
  /** ≤160 characters. */
  body_preview: string;
  source: string;
  dest: NotificationDest;
  sent_by: NotificationPersonRef | null;
  people: number;
  read: number;
  unread: number;
  queued: number;
};

export type AutoSendRow = {
  kind: "auto";
  /** `${day}|${source}` */
  group_key: string;
  source: string;
  category: string | null;
  /** Title of the latest log of the group. */
  title: string;
  sends: number;
  people: number;
  read: number;
  unread: number;
  last_at: string;
};

export type NotificationSendRow = ManualSendRow | AutoSendRow;

export type NotificationSendsDay = { day: string; items: NotificationSendRow[] };

export type NotificationSendsResponse = {
  days: NotificationSendsDay[];
  /** B1: the LAST day returned; send it back as `before` (exclusive) for the next page. */
  next_before: string | null;
  remaining_days: number;
  viewer: NotificationViewer;
};

export type NotificationSendsQuery = {
  origin?: NotificationOrigin;
  dest?: NotificationDestFilter;
  days?: NotificationDaysWindow;
  q?: string;
  before?: string;
  day_count?: number;
};

export async function getNotificationSends(
  query: NotificationSendsQuery = {},
): Promise<NotificationSendsResponse> {
  const params: Record<string, string | number> = {};
  if (query.origin) params.origin = query.origin;
  if (query.dest) params.dest = query.dest;
  if (query.days !== undefined) params.days = query.days;
  if (query.q) params.q = query.q;
  if (query.before) params.before = query.before;
  if (query.day_count) params.day_count = query.day_count;
  return unwrapApiData(
    await apiRequest<unknown>("/admin/notifications/sends", { params }),
  );
}

// ─── GET /admin/notifications/sends/summary ──────────────────────────────────

export type NotificationSendsSummary = {
  window_days: number;
  sends: number;
  people: number;
  read: number;
  unread: number;
  queued: number;
  by_dest: Array<{ kind: NotificationDestKind; sends: number; people: number }>;
};

export async function getNotificationSendsSummary(
  days: 7 | 30 | 90 = 30,
): Promise<NotificationSendsSummary> {
  return unwrapApiData(
    await apiRequest<unknown>("/admin/notifications/sends/summary", { params: { days } }),
  );
}

// ─── GET /admin/notifications/sends/:logId ───────────────────────────────────

export type NotificationTerritoryReads = {
  /** A territory level, or the aggregates `others` («Otros») and `unattributed` («Sin territorio»). */
  level: string;
  id: number | null;
  name: string;
  people: number;
  read: number;
};

export type NotificationSendDetail = {
  log_id: number;
  created_at: string;
  title: string;
  body: string;
  source: string;
  dest: NotificationDest;
  sent_by: NotificationPersonRef | null;
  facts: {
    people: number;
    read: number;
    unread: number;
    queued: number;
    with_app: number;
    inbox_only: number;
  };
  /** One level below the destination, top 6 by people + «Otros». Empty for `user`. */
  reads_by_territory: NotificationTerritoryReads[];
  can_duplicate: boolean;
};

export async function getNotificationSend(logId: number): Promise<NotificationSendDetail> {
  return unwrapApiData(await apiRequest<unknown>(`/admin/notifications/sends/${logId}`));
}

// ─── GET /admin/notifications/sends/:logId/recipients ────────────────────────

export type NotificationReadFilter = "all" | "read" | "unread";

export type NotificationRecipient = {
  user_id: string;
  name: string;
  club_name: string | null;
  read_at: string | null;
};

export type NotificationRecipientsResponse = {
  items: NotificationRecipient[];
  meta: { page: number; limit: number; total: number; totalPages: number };
  counts: { all: number; read: number; unread: number };
};

export async function getNotificationSendRecipients(
  logId: number,
  query: { read?: NotificationReadFilter; q?: string; page?: number; limit?: number } = {},
): Promise<NotificationRecipientsResponse> {
  const params: Record<string, string | number> = {};
  if (query.read && query.read !== "all") params.read = query.read;
  if (query.q) params.q = query.q;
  if (query.page && query.page > 1) params.page = query.page;
  params.limit = query.limit ?? 10;
  return unwrapApiData(
    await apiRequest<unknown>(`/admin/notifications/sends/${logId}/recipients`, { params }),
  );
}

// ─── GET /admin/notifications/auto/:day/:source ──────────────────────────────

export type NotificationAutoGroup = {
  day: string;
  source: string;
  category: string | null;
  mandatory: boolean;
  title_sample: string;
  body_sample: string;
  sends: number;
  facts: { people: number; read: number; unread: number };
  /** One level below the viewer's root. */
  by_child_territory: NotificationTerritoryReads[];
  category_settings: NotificationCategoryRow | null;
};

export async function getNotificationAutoGroup(
  day: string,
  source: string,
): Promise<NotificationAutoGroup> {
  return unwrapApiData(
    await apiRequest<unknown>(
      `/admin/notifications/auto/${encodeURIComponent(day)}/${encodeURIComponent(source)}`,
    ),
  );
}

// ─── Automatic notices (categories) ──────────────────────────────────────────

export type NotificationCategoryRow = {
  id: string;
  mobileEnabled: boolean;
  defaultEnabled: boolean;
  mobileAppVisible: boolean;
  /** Old category nothing sends any more (investiture, validation, requests, camporees). */
  legacy: boolean;
  /** Category its notices arrive as today. */
  legacy_target: string | null;
  sources: string[];
  /** People receiving it today. */
  reach: number;
  sent_30d: { people: number; read: number };
  last_change: { at: string; by: NotificationPersonRef | null } | null;
};

export async function getNotificationCategories(): Promise<NotificationCategoryRow[]> {
  const payload = unwrapApiData<unknown>(
    await apiRequest<unknown>("/admin/notifications/categories"),
  );
  return Array.isArray(payload) ? (payload as NotificationCategoryRow[]) : [];
}

export type NotificationCategoryField = "mobileEnabled" | "defaultEnabled";

export type NotificationCategoryImpact = {
  current_reach: number;
  next_reach: number;
  /** Negative = people who stop receiving it. */
  delta: number;
};

export async function getNotificationCategoryImpact(
  category: string,
  field: NotificationCategoryField,
  value: boolean,
): Promise<NotificationCategoryImpact> {
  return unwrapApiData(
    await apiRequest<unknown>(
      `/admin/notifications/categories/${encodeURIComponent(category)}/impact`,
      { params: { field, value } },
    ),
  );
}

export type PatchNotificationCategoryPayload = {
  category: string;
  mobileEnabled?: boolean;
  defaultEnabled?: boolean;
};

export async function patchNotificationCategory(
  payload: PatchNotificationCategoryPayload,
): Promise<unknown> {
  return apiRequest<unknown>("/admin/notifications/categories", {
    method: "PATCH",
    body: payload,
  });
}

export type NotificationCategorySwitches = { mobileEnabled?: boolean; defaultEnabled?: boolean };

export type NotificationCategoryChange = {
  at: string;
  by: NotificationPersonRef | null;
  before: NotificationCategorySwitches;
  after: NotificationCategorySwitches;
  affected_people: number | null;
};

export async function getNotificationCategoryHistory(
  category: string,
  limit = 20,
): Promise<NotificationCategoryChange[]> {
  const payload = unwrapApiData<unknown>(
    await apiRequest<unknown>(
      `/admin/notifications/categories/${encodeURIComponent(category)}/history`,
      { params: { limit } },
    ),
  );
  return Array.isArray(payload) ? (payload as NotificationCategoryChange[]) : [];
}

// ─── Compose: audience, destinations, people ─────────────────────────────────

export type NotificationTerritoryLevel =
  | "division"
  | "union"
  | "local_field"
  | "club"
  | "club_section";

export type NotificationAudiencePreview = {
  people: number;
  with_app: number;
  inbox_only: number;
  /** Filled for `territory_role`: each radio shows its count; zero disables it. */
  by_audience: Record<NotificationAudience, number> | null;
};

export type NotificationAudienceQuery =
  | { kind: "all" }
  | {
      kind: "territory_role";
      level: NotificationTerritoryLevel;
      id: number;
      club_type_id?: number | null;
      audience?: NotificationAudience | null;
    };

export async function getNotificationAudience(
  query: NotificationAudienceQuery,
): Promise<NotificationAudiencePreview> {
  const params: Record<string, string | number> = { kind: query.kind };
  if (query.kind === "territory_role") {
    params.level = query.level;
    params.id = query.id;
    if (query.club_type_id) params.club_type_id = query.club_type_id;
    if (query.audience) params.audience = query.audience;
  }
  return unwrapApiData(
    await apiRequest<unknown>("/admin/notifications/audience", { params }),
  );
}

export type NotificationDestinationLevel = "system" | "division" | "union" | "local_field" | "club";

export type NotificationDestinationNode = {
  level: NotificationDestinationLevel;
  id: number | null;
  name: string;
  path?: string;
};

export type NotificationDestinations = {
  node: NotificationDestinationNode & { path: string };
  children: NotificationDestinationNode[];
  /** Club types present below the node. */
  club_types: Array<{ id: number; name: string }>;
};

/** Without arguments: the viewer's anchor. */
export async function getNotificationDestinations(
  node?: { level: NotificationDestinationLevel; id: number | null },
): Promise<NotificationDestinations> {
  const params: Record<string, string | number> = {};
  if (node) {
    params.level = node.level;
    if (node.id !== null) params.id = node.id;
  }
  return unwrapApiData(
    await apiRequest<unknown>("/admin/notifications/destinations", { params }),
  );
}

export type NotificationPerson = {
  user_id: string;
  name: string;
  email: string;
  club_name: string | null;
  section_name: string | null;
  has_app: boolean;
};

export async function searchNotificationPeople(
  q: string,
  limit = 10,
): Promise<NotificationPerson[]> {
  const payload = unwrapApiData<unknown>(
    await apiRequest<unknown>("/admin/notifications/people", { params: { q, limit } }),
  );
  return Array.isArray(payload) ? (payload as NotificationPerson[]) : [];
}

// ─── Sends (§3.4) ────────────────────────────────────────────────────────────

export type NotificationSendBase = {
  title: string;
  body: string;
  /** One per open compose sheet: a repeat returns the same log (double-click guard). */
  client_request_id?: string;
};

export type NotificationSendResult = { log_id: number; people: number; queued: boolean };

export async function sendNotificationToUser(
  payload: NotificationSendBase & { user_id: string },
): Promise<NotificationSendResult> {
  return unwrapApiData(
    await apiRequest<unknown>("/admin/notifications/sends/user", { method: "POST", body: payload }),
  );
}

export async function sendNotificationToTerritory(
  payload: NotificationSendBase & {
    level: NotificationTerritoryLevel;
    id: number;
    club_type_id?: number;
    audience: NotificationAudience;
  },
): Promise<NotificationSendResult> {
  return unwrapApiData(
    await apiRequest<unknown>("/admin/notifications/sends/territory", {
      method: "POST",
      body: payload,
    }),
  );
}

export async function sendNotificationToAll(
  payload: NotificationSendBase,
): Promise<NotificationSendResult> {
  return unwrapApiData(
    await apiRequest<unknown>("/admin/notifications/sends/all", { method: "POST", body: payload }),
  );
}
