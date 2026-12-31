import { SACDIA_DISPLAY_TIMEZONE } from "@/lib/format-locale";

/**
 * A cron expression in words, in the display zone (Ciudad de México).
 * Pure and structured: the screen turns it into text with its own messages,
 * so the formatter never writes a sentence in a language.
 */
export type ScheduleWords =
  | { kind: "everyMinutes"; minutes: number }
  | { kind: "everyHour" }
  | { kind: "everyHours"; hours: number }
  /** `time` is `HH:MM` in the display zone. */
  | { kind: "daily"; time: string }
  /** `days` are weekdays 0 (Sunday) to 6 (Saturday), in the display zone. */
  | { kind: "weekly"; days: number[]; time: string }
  /** `days` are days of the month, sorted, in the display zone. */
  | { kind: "monthly"; days: number[]; time: string }
  | { kind: "yearly"; month: number; day: number; time: string }
  /** Anything the formatter does not recognise. */
  | { kind: "custom" };

/** How often a job runs, for grouping rows: the headers of the table. */
export const SCHEDULE_GROUPS = ["frequent", "daily", "weekly", "monthly", "yearly", "other"] as const;
export type ScheduleGroup = (typeof SCHEDULE_GROUPS)[number];

const FIELD = /^[\d*/,\-]+$/;

/** Offset of `timeZone` from UTC, in minutes, at `at`. */
export function zoneOffsetMinutes(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour") % 24,
    get("minute"),
    get("second"),
  );
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
}

/** Values of one cron field (`5`, `1-3`, `5,20,35,50`, a step like `every 15`); null when it cannot be read. */
function expandField(field: string, min: number, max: number): number[] | null {
  if (!FIELD.test(field)) return null;
  const out = new Set<number>();
  for (const part of field.split(",")) {
    const [range, stepText] = part.split("/");
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step < 1 || range === undefined) return null;
    let from: number;
    let to: number;
    if (range === "*") {
      from = min;
      to = max;
    } else if (range.includes("-")) {
      const [a, b] = range.split("-").map(Number);
      if (a === undefined || b === undefined) return null;
      from = a;
      to = b;
    } else {
      from = Number(range);
      to = stepText === undefined ? from : max;
    }
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < min || to > max || from > to) {
      return null;
    }
    for (let v = from; v <= to; v += step) out.add(v);
  }
  return [...out].sort((a, b) => a - b);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Same gap between neighbours (and around the hour), so «5,20,35,50» is every 15 min. */
function evenStep(values: number[], cycle: number): number | null {
  if (values.length < 2) return null;
  const step = values[1]! - values[0]!;
  for (let i = 1; i < values.length; i++) {
    if (values[i]! - values[i - 1]! !== step) return null;
  }
  const wrap = values[0]! + cycle - values[values.length - 1]!;
  return wrap === step ? step : null;
}

/**
 * Words for a 5-field cron expression. `timeZone` is the job's zone (null =
 * server time, UTC on Render); the result is shown in `displayZone`.
 * Unknown shapes come back as `{ kind: "custom" }`.
 */
export function describeSchedule(
  schedule: string,
  timeZone: string | null | undefined,
  options: { at?: Date; displayZone?: string } = {},
): ScheduleWords {
  const at = options.at ?? new Date();
  const displayZone = options.displayZone ?? SACDIA_DISPLAY_TIMEZONE;
  const fields = schedule.trim().split(/\s+/);
  if (fields.length !== 5) return { kind: "custom" };
  const [minF, hourF, domF, monF, dowF] = fields as [string, string, string, string, string];

  const minutes = expandField(minF, 0, 59);
  const hours = expandField(hourF, 0, 23);
  if (!minutes || !hours) return { kind: "custom" };
  const everyHourField = hourF === "*";

  // Sub-daily: every N minutes / every hour / every N hours. No day or zone shift matters.
  if (domF === "*" && monF === "*" && dowF === "*") {
    if (everyHourField) {
      if (minutes.length === 1) return { kind: "everyHour" };
      const step = evenStep(minutes, 60);
      return step ? { kind: "everyMinutes", minutes: step } : { kind: "custom" };
    }
    if (minutes.length === 1 && minutes[0] === 0 && hours.length > 1) {
      const step = evenStep(hours, 24);
      if (step) return { kind: "everyHours", hours: step };
    }
  }

  // The rest runs at one fixed time of day.
  if (everyHourField || minutes.length !== 1 || hours.length !== 1) return { kind: "custom" };
  const sourceZone = timeZone || "UTC";
  const shift = zoneOffsetMinutes(displayZone, at) - zoneOffsetMinutes(sourceZone, at);
  const total = hours[0]! * 60 + minutes[0]! + shift;
  const dayShift = Math.floor(total / 1440);
  const minuteOfDay = ((total % 1440) + 1440) % 1440;
  const time = `${pad(Math.floor(minuteOfDay / 60))}:${pad(minuteOfDay % 60)}`;

  const dows = dowF === "*" ? null : expandField(dowF.replace(/\b7\b/g, "0"), 0, 6);
  const doms = domF === "*" ? null : expandField(domF, 1, 31);
  const months = monF === "*" ? null : expandField(monF, 1, 12);
  if (dowF !== "*" && !dows) return { kind: "custom" };
  if (domF !== "*" && !doms) return { kind: "custom" };
  if (monF !== "*" && !months) return { kind: "custom" };

  if (!dows && !doms && !months) return { kind: "daily", time };
  if (dows && !doms && !months) {
    return {
      kind: "weekly",
      days: [...new Set(dows.map((d) => (((d + dayShift) % 7) + 7) % 7))].sort((a, b) => a - b),
      time,
    };
  }
  // A day of the month that moves with the zone depends on the month length: not worth guessing.
  if (doms && !dows && dayShift !== 0) return { kind: "custom" };
  if (doms && !dows && !months) return { kind: "monthly", days: doms, time };
  if (doms && doms.length === 1 && months && months.length === 1 && !dows) {
    return { kind: "yearly", month: months[0]!, day: doms[0]!, time };
  }
  return { kind: "custom" };
}

export function scheduleGroup(words: ScheduleWords): ScheduleGroup {
  switch (words.kind) {
    case "everyMinutes":
    case "everyHour":
    case "everyHours":
      return "frequent";
    case "daily":
      return "daily";
    case "weekly":
      return "weekly";
    case "monthly":
      return "monthly";
    case "yearly":
      return "yearly";
    default:
      return "other";
  }
}
