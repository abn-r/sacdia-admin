import { describe, expect, it } from "vitest";
import {
  camporeeTabHref,
  defaultViewOf,
  legacyDetailRedirect,
  resolveCamporeeLocation,
} from "./groups";

describe("resolveCamporeeLocation", () => {
  it("opens Ahora by default", () => {
    expect(resolveCamporeeLocation(undefined)).toEqual({ tab: "ahora", view: null });
    expect(resolveCamporeeLocation("nonsense")).toEqual({ tab: "ahora", view: null });
  });

  it("accepts the six tabs, with their default view", () => {
    for (const tab of ["ahora", "inscripciones", "programa", "logistica", "puntuacion", "datos"] as const) {
      expect(resolveCamporeeLocation(tab).tab).toBe(tab);
    }
    expect(resolveCamporeeLocation("inscripciones")).toEqual({ tab: "inscripciones", view: "summary" });
    expect(resolveCamporeeLocation("programa")).toEqual({ tab: "programa", view: "agenda" });
    expect(resolveCamporeeLocation("logistica")).toEqual({ tab: "logistica", view: "summary" });
  });

  it("accepts a valid view and falls back for an invalid one", () => {
    expect(resolveCamporeeLocation("inscripciones", "payments").view).toBe("payments");
    expect(resolveCamporeeLocation("inscripciones", "events").view).toBe(
      defaultViewOf("inscripciones"),
    );
    expect(resolveCamporeeLocation("puntuacion", "anything").view).toBeNull();
  });

  describe("legacy group links", () => {
    it("summary -> ahora", () => {
      expect(resolveCamporeeLocation("summary")).toEqual({ tab: "ahora", view: null });
    });
    it("registrations keeps its view, and opens the summary otherwise", () => {
      expect(resolveCamporeeLocation("registrations", "members")).toEqual({
        tab: "inscripciones",
        view: "members",
      });
      expect(resolveCamporeeLocation("registrations", "pending").view).toBe("pending");
      expect(resolveCamporeeLocation("registrations")).toEqual({
        tab: "inscripciones",
        view: "summary",
      });
    });
    it("money -> inscripciones when payments (also by default), logistica otherwise", () => {
      expect(resolveCamporeeLocation("money", "payments")).toEqual({
        tab: "inscripciones",
        view: "payments",
      });
      expect(resolveCamporeeLocation("money")).toEqual({ tab: "inscripciones", view: "payments" });
      expect(resolveCamporeeLocation("money", "orders")).toEqual({ tab: "logistica", view: "orders" });
      expect(resolveCamporeeLocation("money", "merchandise")).toEqual({
        tab: "logistica",
        view: "merchandise",
      });
      expect(resolveCamporeeLocation("money", "supplies")).toEqual({
        tab: "logistica",
        view: "summary",
      });
    });
    it("program -> programa, scores -> puntuacion", () => {
      expect(resolveCamporeeLocation("program", "staff")).toEqual({ tab: "programa", view: "staff" });
      expect(resolveCamporeeLocation("program", "events")).toEqual({ tab: "programa", view: "agenda" });
      expect(resolveCamporeeLocation("scores", "results")).toEqual({ tab: "puntuacion", view: null });
    });
  });

  it("maps every old flat tab", () => {
    expect(resolveCamporeeLocation("events")).toEqual({ tab: "programa", view: "agenda" });
    expect(resolveCamporeeLocation("staff")).toEqual({ tab: "programa", view: "staff" });
    expect(resolveCamporeeLocation("payments")).toEqual({ tab: "inscripciones", view: "payments" });
    expect(resolveCamporeeLocation("payment-orders")).toEqual({ tab: "logistica", view: "orders" });
    expect(resolveCamporeeLocation("merchandise-orders")).toEqual({
      tab: "logistica",
      view: "merchandise",
    });
    expect(resolveCamporeeLocation("supplies")).toEqual({ tab: "logistica", view: "summary" });
    expect(resolveCamporeeLocation("ranking").tab).toBe("puntuacion");
    expect(resolveCamporeeLocation("judges").tab).toBe("puntuacion");
    expect(resolveCamporeeLocation("info").tab).toBe("ahora");
    expect(resolveCamporeeLocation("members")).toEqual({ tab: "inscripciones", view: "members" });
  });
});

describe("camporeeTabHref", () => {
  it("builds local and union URLs and omits the default view", () => {
    expect(camporeeTabHref("local", 7, "ahora")).toBe("/dashboard/campamentos/7");
    expect(camporeeTabHref("local", 7, "inscripciones", "summary")).toBe(
      "/dashboard/campamentos/7?tab=inscripciones",
    );
    expect(camporeeTabHref("union", 3, "inscripciones", "pending")).toBe(
      "/dashboard/campamentos/union/3?tab=inscripciones&view=pending",
    );
    expect(camporeeTabHref("local", 7, "programa", "staff")).toBe(
      "/dashboard/campamentos/7?tab=programa&view=staff",
    );
    expect(camporeeTabHref("local", 7, "puntuacion")).toBe("/dashboard/campamentos/7?tab=puntuacion");
  });
});

describe("legacyDetailRedirect", () => {
  it("sends old tabs to their tab and keeps the other filters", () => {
    expect(legacyDetailRedirect("local", 7, { tab: "events", q: "nudos", venue: "3" })).toBe(
      "/dashboard/campamentos/7?q=nudos&venue=3&tab=programa",
    );
    expect(legacyDetailRedirect("union", 3, { tab: "staff" })).toBe(
      "/dashboard/campamentos/union/3?tab=programa&view=staff",
    );
    expect(legacyDetailRedirect("local", 7, { tab: "info" })).toBe("/dashboard/campamentos/7");
    expect(legacyDetailRedirect("local", 7, { tab: "ranking" })).toBe(
      "/dashboard/campamentos/7?tab=puntuacion",
    );
  });

  it("sends the old groups (and their views) too", () => {
    expect(legacyDetailRedirect("local", 7, { tab: "money", view: "payments" })).toBe(
      "/dashboard/campamentos/7?tab=inscripciones&view=payments",
    );
    expect(legacyDetailRedirect("local", 7, { tab: "money", view: "supplies" })).toBe(
      "/dashboard/campamentos/7?tab=logistica",
    );
    expect(legacyDetailRedirect("local", 7, { tab: "scores" })).toBe(
      "/dashboard/campamentos/7?tab=puntuacion",
    );
    expect(legacyDetailRedirect("local", 7, { tab: "summary" })).toBe("/dashboard/campamentos/7");
  });

  it("leaves canonical and unknown URLs alone", () => {
    expect(legacyDetailRedirect("local", 7, { tab: "logistica", view: "orders" })).toBeNull();
    expect(legacyDetailRedirect("local", 7, {})).toBeNull();
    expect(legacyDetailRedirect("local", 7, { tab: "nonsense" })).toBeNull();
  });
});
