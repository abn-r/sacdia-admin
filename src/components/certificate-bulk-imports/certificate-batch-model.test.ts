import { describe, expect, it } from "vitest";
import {
  batchSituation,
  hasImpossibleReadDate,
  historyEvents,
  isInstitutionalItem,
  readMatch,
} from "@/components/certificate-bulk-imports/certificate-batch-model";

const honor = (name: string) => ({ honor: { honor_id: 1, name }, class: null });

describe("readMatch", () => {
  it("matches ignoring case, accents and spaces", () => {
    expect(readMatch({ detected_name: "  NUTRICION ", ...honor("Nutrición") }, false)).toBe("ok");
  });

  it("calls a prefix or a shared start «similar» and anything else «different»", () => {
    expect(readMatch({ detected_name: "NUTRICI", ...honor("Nutrición") }, false)).toBe("similar");
    expect(readMatch({ detected_name: "Cocina", ...honor("Nutrición") }, false)).toBe("different");
  });

  it("separates a failed reading from a page without text", () => {
    expect(readMatch({ detected_name: null, ...honor("Aves") }, true)).toBe("failed");
    expect(readMatch({ detected_name: "", ...honor("Aves") }, true)).toBe("failed");
    expect(readMatch({ detected_name: "", ...honor("Aves") }, false)).toBe("empty");
  });
});

describe("batchSituation", () => {
  it("is decided by the visible rows: open first, then returned, then done", () => {
    expect(batchSituation([{ status: "APPROVED" }, { status: "RESUBMITTED" }])).toBe("decide");
    expect(batchSituation([{ status: "APPROVED" }, { status: "REJECTED" }])).toBe("member");
    expect(batchSituation([{ status: "APPROVED" }])).toBe("done");
  });
});

describe("hasImpossibleReadDate", () => {
  it("only matters on an open row whose read date differs from the typed one", () => {
    expect(hasImpossibleReadDate({ detected_date: "2052-08-30", completed_at: "2025-08-30", status: "SUBMITTED" })).toBe(true);
    expect(hasImpossibleReadDate({ detected_date: "2025-08-30", completed_at: "2025-08-30T00:00:00Z", status: "SUBMITTED" })).toBe(false);
    expect(hasImpossibleReadDate({ detected_date: "2052-08-30", completed_at: "2025-08-30", status: "APPROVED" })).toBe(false);
    expect(hasImpossibleReadDate({ detected_date: null, completed_at: "2025-08-30", status: "SUBMITTED" })).toBe(false);
  });
});

describe("historyEvents", () => {
  it("keeps the events a reviewer cares about, newest first", () => {
    const events = [
      { event_id: "1", batch_id: "b", action: "DRAFT_CREATED", created_at: "2026-12-01T00:00:00Z" },
      { event_id: "2", batch_id: "b", action: "BATCH_SUBMITTED", created_at: "2026-12-02T00:00:00Z" },
      { event_id: "3", batch_id: "b", action: "OCR_PROCESSED", created_at: "2026-12-03T00:00:00Z" },
      { event_id: "4", batch_id: "b", action: "ITEM_APPROVED", created_at: "2026-12-04T00:00:00Z" },
    ];
    expect(historyEvents(events).map((event) => event.event_id)).toEqual(["4", "2"]);
  });
});

describe("isInstitutionalItem", () => {
  it("hides GM-02 and GM-03 only", () => {
    expect(isInstitutionalItem({ class: { class_id: 1, name: "x", asset_code: "GM-02" } })).toBe(true);
    expect(isInstitutionalItem({ class: { class_id: 1, name: "x", asset_code: "GM-01" } })).toBe(false);
    expect(isInstitutionalItem({ class: null })).toBe(false);
  });
});
