import { describe, expect, it } from "vitest";
import type { ResourceItem } from "@/lib/api/resources";
import {
  FILE_ACCEPT,
  MAX_FILE_BYTES,
  categoryNameOf,
  checkFile,
  clubTypeOf,
  formatFileSize,
  isHttpsUrl,
  readOnlyReason,
  resourceMeta,
  titleFromFileName,
  typeOfExtension,
} from "./resource-display";

const full = { canCreate: true, canUpdate: true, canDelete: true };

function item(patch: Partial<ResourceItem> = {}): ResourceItem {
  return {
    resource_id: "9c7b0cf5-0b0b-4db8-b488-90f2fd2a4d3e",
    title: "Programa",
    description: null,
    resource_type: "document",
    resource_category_id: null,
    club_type_id: null,
    scope_level: "local_field",
    scope_id: 7,
    scope_name: "Campo Valle Alto",
    file_name: "programa.pdf",
    file_size: 1887436,
    active: true,
    created_at: "2026-12-08T19:00:00Z",
    uploaded_by_user: { user_id: "u1", name: "Sofía Lagos" },
    can_edit: true,
    can_delete: true,
    ...patch,
  };
}

describe("accept lists (F3)", () => {
  it("are exactly the ones the backend validates", () => {
    expect(FILE_ACCEPT).toEqual({
      document: ".pdf,.doc,.docx,.xls,.xlsx",
      audio: ".mp3,.wav,.ogg",
      image: ".jpg,.jpeg,.png,.webp",
    });
  });

  it("maps extensions to resource types and rejects the rest", () => {
    expect(typeOfExtension("xlsx")).toBe("document");
    expect(typeOfExtension("ogg")).toBe("audio");
    expect(typeOfExtension("jpeg")).toBe("image");
    expect(typeOfExtension("pptx")).toBeNull();
    expect(typeOfExtension("m4a")).toBeNull();
    expect(typeOfExtension("gif")).toBeNull();
  });
});

describe("checkFile", () => {
  it("accepts a known extension under 50 MB", () => {
    expect(checkFile({ name: "Himno.MP3", size: 1000 })).toEqual({ ok: true, ext: "mp3", type: "audio" });
  });

  it("rejects unknown extensions, oversize files and a different type when replacing", () => {
    expect(checkFile({ name: "deck.pptx", size: 10 })).toMatchObject({ ok: false, reason: "extension", ext: "pptx" });
    expect(checkFile({ name: "sin-extension", size: 10 })).toMatchObject({ ok: false, reason: "extension", ext: null });
    expect(checkFile({ name: "a.pdf", size: MAX_FILE_BYTES + 1 })).toMatchObject({ ok: false, reason: "size" });
    expect(checkFile({ name: "a.png", size: 10 }, "document")).toMatchObject({ ok: false, reason: "type", type: "image" });
    expect(checkFile({ name: "a.docx", size: 10 }, "document")).toMatchObject({ ok: true });
  });
});

describe("display helpers", () => {
  it("builds a title from a file name", () => {
    expect(titleFromFileName("programa-campamento_2027.pdf")).toBe("Programa campamento 2027");
  });

  it("formats sizes in the viewer's locale", () => {
    expect(formatFileSize(1887436, "es")).toBe("1,8 MB");
    expect(formatFileSize(73728, "en")).toBe("72 KB");
    expect(formatFileSize(0, "es")).toBeNull();
  });

  it("describes the meta line per type", () => {
    expect(resourceMeta(item(), "es")).toEqual({ kind: "file", ext: "PDF", size: "1,8 MB" });
    expect(
      resourceMeta(item({ resource_type: "video_link", external_url: "https://www.youtube.com/watch?v=1" }), "es"),
    ).toEqual({ kind: "link", host: "youtube.com" });
    expect(resourceMeta(item({ resource_type: "text" }), "es")).toEqual({ kind: "text" });
  });

  it("only takes https links", () => {
    expect(isHttpsUrl("https://vimeo.com/1")).toBe(true);
    expect(isHttpsUrl("http://vimeo.com/1")).toBe(false);
    expect(isHttpsUrl("vimeo.com")).toBe(false);
  });

  it("names the category and club type from the row or the loaded lists", () => {
    const categories = [{ resource_category_id: 3, name: "Formularios" }];
    expect(categoryNameOf(item({ resource_category_id: 3 }), categories)).toBe("Formularios");
    expect(
      categoryNameOf(item({ resource_category_id: 9, resource_categories: { resource_category_id: 9, name: "Manuales" } }), []),
    ).toBe("Manuales");
    expect(categoryNameOf(item(), categories)).toBeNull();
    expect(clubTypeOf(item({ club_type_id: 2 }), [{ club_type_id: 2, name: "Conquistadores" }])?.name).toBe("Conquistadores");
    expect(clubTypeOf(item(), [])).toBeNull();
  });
});

describe("readOnlyReason (anchor rule, §2.2 and §9.8)", () => {
  it("is empty when the viewer may edit and delete", () => {
    expect(readOnlyReason(item(), full)).toBeNull();
  });

  it("says a reading role only reads", () => {
    expect(readOnlyReason(item({ can_edit: false, can_delete: false }), { ...full, canUpdate: false })).toEqual({
      key: "roleReads",
    });
  });

  it("names who publishes it when it is not at the viewer's anchor", () => {
    expect(readOnlyReason(item({ can_edit: false, scope_level: "system", scope_name: null }), full)).toEqual({ key: "system" });
    expect(
      readOnlyReason(item({ can_edit: false, scope_level: "union", scope_name: "Unión Cordillera" }), full),
    ).toEqual({ key: "otherTerritory", level: "union", name: "Unión Cordillera" });
  });

  it("tells assistant admins that deleting is for administration", () => {
    expect(readOnlyReason(item({ can_delete: false }), { ...full, canDelete: false })).toEqual({ key: "noDelete" });
  });

  it("marks deleted rows below the anchor as read-only for restore", () => {
    const below = { ...item({ active: false, can_edit: false, can_delete: false }), can_restore: false };
    expect(readOnlyReason(below, full)).toEqual({ key: "restoreOther", level: "local_field", name: "Campo Valle Alto" });
    expect(readOnlyReason({ ...below, can_restore: true }, full)).toBeNull();
  });
});
