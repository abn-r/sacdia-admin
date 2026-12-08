import { z } from "zod";

/**
 * Edit of the personal data (`PATCH /users/:id`, `UpdateUserDto`). Email is not
 * here (it is how the person signs in). The phone is not here either: the
 * `users` table has no phone column and the detail payload carries none.
 */

export type PersonalFormMessages = {
  required: string;
  tooLong: string;
  invalidDate: string;
  futureDate: string;
  baptismDateRequired: string;
};

export type PersonalGender = "M" | "F" | "";

export type PersonalFormValues = {
  name: string;
  paternal_last_name: string;
  maternal_last_name: string;
  birthday: string;
  gender: PersonalGender;
  baptism: boolean;
  baptism_date: string;
};

const NAME_MAX = 100;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** `YYYY-MM-DD` is a real calendar day (2017-02-31 is not). */
export function isRealDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function todayIso(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function buildPersonalSchema(messages: PersonalFormMessages, now: Date = new Date()) {
  const today = todayIso(now);
  const optionalDate = z
    .string()
    .refine((value) => value === "" || isRealDate(value), messages.invalidDate)
    .refine((value) => value === "" || value <= today, messages.futureDate);

  return z
    .object({
      name: z.string().trim().min(1, messages.required).max(NAME_MAX, messages.tooLong),
      paternal_last_name: z.string().trim().min(1, messages.required).max(NAME_MAX, messages.tooLong),
      maternal_last_name: z.string().trim().max(NAME_MAX, messages.tooLong),
      birthday: optionalDate,
      gender: z.enum(["M", "F", ""]),
      baptism: z.boolean(),
      baptism_date: optionalDate,
    })
    .refine((values) => !values.baptism || values.baptism_date !== "", {
      message: messages.baptismDateRequired,
      path: ["baptism_date"],
    });
}

/** The stored date as an `<input type="date">` value. */
export function toDateInput(raw: string | null | undefined): string {
  if (!raw) return "";
  const day = raw.slice(0, 10);
  return ISO_DATE.test(day) ? day : "";
}

/** The stored gender (`M`, `F`, `Masculino`, `Femenino`) as the form option. */
export function normalizeGender(raw: string | null | undefined): PersonalGender {
  const first = raw?.trim().charAt(0).toUpperCase();
  return first === "M" || first === "F" ? first : "";
}

export type PersonalPatch = {
  name?: string;
  paternal_last_name?: string;
  maternal_last_name?: string;
  birthday?: string;
  gender?: "M" | "F";
  baptism?: boolean;
  baptism_date?: string;
};

/**
 * Only what changed, in the shape of `UpdateUserDto`. The backend refuses a
 * baptism date when `baptism` is false, so it is never sent in that case; when
 * `baptism` is true the date travels with it.
 */
export function buildPersonalPatch(
  values: PersonalFormValues,
  initial: PersonalFormValues,
): PersonalPatch {
  const patch: PersonalPatch = {};
  const name = values.name.trim();
  const paternal = values.paternal_last_name.trim();
  const maternal = values.maternal_last_name.trim();
  if (name !== initial.name.trim()) patch.name = name;
  if (paternal !== initial.paternal_last_name.trim()) patch.paternal_last_name = paternal;
  if (maternal !== initial.maternal_last_name.trim()) patch.maternal_last_name = maternal;
  if (values.birthday !== "" && values.birthday !== initial.birthday) patch.birthday = values.birthday;
  if (values.gender !== "" && values.gender !== initial.gender) patch.gender = values.gender;

  const baptismChanged =
    values.baptism !== initial.baptism ||
    (values.baptism && values.baptism_date !== initial.baptism_date);
  if (baptismChanged) {
    patch.baptism = values.baptism;
    if (values.baptism) patch.baptism_date = values.baptism_date;
  }
  return patch;
}
