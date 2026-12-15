import type {
  ClubTypeRef,
  ResourceCategoryRef,
  ResourceItem,
  ResourceTrashItem,
  ResourceType,
  ScopeLevel,
} from "@/lib/api/resources";

/*
 * Pure helpers of the Recursos screen. No user-facing words live here (F22):
 * they return data the components turn into `ops.resources.*` messages.
 */

/** Accept lists, exactly as the backend validates them (F3). */
export const FILE_ACCEPT: Readonly<Record<"document" | "audio" | "image", string>> = {
  document: ".pdf,.doc,.docx,.xls,.xlsx",
  audio: ".mp3,.wav,.ogg",
  image: ".jpg,.jpeg,.png,.webp",
};

export const FILE_RESOURCE_TYPES: readonly ResourceType[] = ["document", "audio", "image"];
export const ACCEPT_ANY_FILE = Object.values(FILE_ACCEPT).join(",");
export const MAX_FILE_MB = 50;
export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;
export const TITLE_MAX = 150;
export const CATEGORY_NAME_MAX = 80;

export function isFileType(type: ResourceType): type is "document" | "audio" | "image" {
  return (FILE_RESOURCE_TYPES as readonly string[]).includes(type);
}

/** Lower-case extension of a file name or URL path ("pdf"), or null. */
export function extensionOf(source: string | null | undefined): string | null {
  if (!source) return null;
  const path = source.split(/[?#]/)[0] ?? "";
  const match = /\.([A-Za-z0-9]{1,5})$/.exec(path);
  return match?.[1] ? match[1].toLowerCase() : null;
}

/** Resource type a file extension uploads as, or null when not accepted. */
export function typeOfExtension(ext: string | null): "document" | "audio" | "image" | null {
  if (!ext) return null;
  for (const [type, list] of Object.entries(FILE_ACCEPT) as Array<[keyof typeof FILE_ACCEPT, string]>) {
    if (list.split(",").includes(`.${ext}`)) return type;
  }
  return null;
}

export type FileCheck =
  | { ok: true; ext: string; type: "document" | "audio" | "image" }
  | { ok: false; ext: string | null; reason: "extension" | "size" | "type"; type?: ResourceType };

/**
 * Whether a file can be uploaded: accepted extension, ≤ 50 MB and, when
 * replacing, the same resource type as the current file.
 */
export function checkFile(file: { name: string; size: number }, sameTypeAs?: ResourceType): FileCheck {
  const ext = extensionOf(file.name);
  const type = typeOfExtension(ext);
  if (!type || !ext) return { ok: false, ext, reason: "extension" };
  if (file.size > MAX_FILE_BYTES) return { ok: false, ext, reason: "size", type };
  if (sameTypeAs && sameTypeAs !== type) return { ok: false, ext, reason: "type", type };
  return { ok: true, ext, type };
}

/** «Programa campamento 2027» from «programa-campamento-2027.pdf». */
export function titleFromFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "";
}

/** Host of an external URL without "www." ("youtube.com"), or null. */
export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function isHttpsUrl(value: string): boolean {
  return /^https:\/\/[^\s.]+\.[^\s]+$/.test(value.trim());
}

/** «2,3 MB» / «72 KB» in the viewer's locale. */
export function formatFileSize(bytes: number | null | undefined, locale: string): string | null {
  if (!bytes || bytes <= 0) return null;
  const units = ["B", "KB", "MB", "GB"] as const;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit >= 2 && value < 100 ? 1 : 0;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)} ${units[unit]}`;
}

/** What the meta line shows after the title: an extension and size, a host, or plain text. */
export type ResourceMeta =
  | { kind: "file"; ext: string | null; size: string | null }
  | { kind: "link"; host: string | null }
  | { kind: "text" };

export function resourceMeta(
  item: Pick<ResourceItem, "resource_type" | "file_name" | "file_size" | "external_url">,
  locale: string,
): ResourceMeta {
  if (item.resource_type === "video_link") return { kind: "link", host: hostOf(item.external_url) };
  if (item.resource_type === "text") return { kind: "text" };
  const ext = extensionOf(item.file_name);
  return { kind: "file", ext: ext ? ext.toUpperCase() : null, size: formatFileSize(item.file_size, locale) };
}

/** Category name from the row or the loaded list; null = «Sin categoría». */
export function categoryNameOf(
  item: Pick<ResourceItem, "resource_category_id"> & { resource_categories?: ResourceCategoryRef | null },
  categories: ReadonlyArray<{ resource_category_id: number; name: string }>,
): string | null {
  if (item.resource_categories?.name) return item.resource_categories.name;
  if (!item.resource_category_id) return null;
  return categories.find((c) => c.resource_category_id === item.resource_category_id)?.name ?? null;
}

/** Club type from the row or the catalog; null = «Todos los clubes». */
export function clubTypeOf(
  item: Pick<ResourceItem, "club_type_id"> & { club_types?: ClubTypeRef | null },
  clubTypes: readonly ClubTypeRef[],
): ClubTypeRef | null {
  if (item.club_types?.name) return item.club_types;
  if (!item.club_type_id) return null;
  return clubTypes.find((c) => c.club_type_id === item.club_type_id) ?? { club_type_id: item.club_type_id, name: "" };
}

export type ViewerTier = "all" | "division" | "union" | "local_field" | "open";

export type ResourceAccess = {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
};

/**
 * Why a resource is read-only for the viewer (one line), or null. Edit,
 * delete and restore only at the viewer's exact anchor (contract §2.2, §9.8).
 */
export type ReadOnlyReason =
  | { key: "roleReads" }
  | { key: "system" }
  | { key: "otherTerritory"; level: Exclude<ScopeLevel, "system">; name: string }
  | { key: "restoreOther"; level: Exclude<ScopeLevel, "system">; name: string }
  | { key: "noDelete" };

export function readOnlyReason(
  item: Pick<ResourceItem, "active" | "can_edit" | "can_delete" | "scope_level" | "scope_name"> &
    Partial<Pick<ResourceTrashItem, "can_restore">>,
  access: ResourceAccess,
): ReadOnlyReason | null {
  const level = item.scope_level;
  const name = item.scope_name ?? "";
  if (!item.active) {
    if (item.can_restore ?? item.can_delete) return null;
    if (level === "system") return { key: "system" };
    return { key: "restoreOther", level, name };
  }
  if (!access.canUpdate) return { key: "roleReads" };
  if (!item.can_edit) return level === "system" ? { key: "system" } : { key: "otherTerritory", level, name };
  if (!access.canDelete) return { key: "noDelete" };
  return null;
}
