import { describe, expect, it } from "vitest";
import { dayDistance, formatClock, formatRelative, formatWhen, capitalizeFirst } from "./system-time";

// Thursday 17 Dec 2026, 10:42 in Mexico City (16:42 UTC).
const NOW = new Date("2026-12-17T16:42:00Z");
const at = (mexico: string) => new Date(`${mexico}:00-06:00`).toISOString();

describe("formatWhen", () => {
  it("says today, yesterday and tomorrow with the time, in Mexico City", () => {
    expect(formatWhen(at("2026-12-17T10:31"), "es", NOW)).toBe("hoy 10:31");
    expect(formatWhen(at("2026-12-16T21:20"), "es", NOW)).toBe("ayer 21:20");
    expect(formatWhen(at("2026-12-18T02:00"), "es", NOW)).toBe("mañana 02:00");
  });

  it("uses the Mexico City day, not the UTC day", () => {
    // 03:30 UTC on the 18th is still the 17th, 21:30, in Mexico City.
    expect(formatWhen("2026-12-18T03:30:00Z", "es", NOW)).toBe("hoy 21:30");
  });

  it("writes other days with Intl and adds the year when it is not this one", () => {
    expect(formatWhen(at("2026-12-15T18:20"), "es", NOW)).toBe("15 dic 18:20");
    expect(formatWhen(at("2026-12-15T18:20"), "es", NOW, { time: false })).toBe("15 dic");
    expect(formatWhen(at("2027-01-01T00:05"), "es", NOW)).toMatch(/^1 ene 2027 00:05$/);
  });

  it("follows the locale", () => {
    expect(formatWhen(at("2026-12-17T10:31"), "en", NOW)).toBe("today 10:31");
    expect(formatWhen(at("2026-12-16T21:20"), "pt-BR", NOW)).toBe("ontem 21:20");
    expect(formatWhen(at("2026-12-18T02:00"), "fr", NOW)).toBe("demain 02:00");
  });

  it("returns a dash for a missing or unreadable date", () => {
    expect(formatWhen(null, "es", NOW)).toBe("—");
    expect(formatWhen("nope", "es", NOW)).toBe("—");
  });
});

describe("helpers", () => {
  it("measures day distance and formats the clock", () => {
    expect(dayDistance(new Date(at("2026-12-19T01:00")), NOW)).toBe(2);
    expect(dayDistance(new Date(at("2026-12-17T23:59")), NOW)).toBe(0);
    expect(formatClock(NOW, "es")).toBe("10:42");
  });

  it("says how far a time is in minutes, hours or days", () => {
    expect(formatRelative(at("2026-12-17T10:45"), "es", NOW)).toBe("dentro de 3 minutos");
    expect(formatRelative(at("2026-12-17T12:42"), "es", NOW)).toBe("dentro de 2 horas");
    expect(formatRelative(at("2026-12-20T10:42"), "es", NOW)).toBe("dentro de 3 días");
    expect(formatRelative(null, "es", NOW)).toBe("");
  });

  it("capitalizes", () => {
    expect(capitalizeFirst("hoy 10:31")).toBe("Hoy 10:31");
    expect(capitalizeFirst("")).toBe("");
  });
});
