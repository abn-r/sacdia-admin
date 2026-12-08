/**
 * New-password rule of the backend (`IsNewPassword`, `auth/password-policy.ts`):
 * 12 to 128 characters with a lowercase letter, an uppercase letter, a digit
 * and one of `@$!%*?&`. `AdminSetPasswordDto` uses it for the admin override.
 */
export const NEW_PASSWORD_MIN_LENGTH = 12;
export const NEW_PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_SYMBOLS = "@$!%*?&";

const LOWER = "abcdefghijkmnopqrstuvwxyz"; // no "l": easy to confuse when read aloud
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no "I" or "O"
const DIGITS = "23456789"; // no "0" or "1"
const ALL = LOWER + UPPER + DIGITS + PASSWORD_SYMBOLS;

/** The backend pattern: three lookaheads plus the first character in the allowed set. */
const COMPLEXITY = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;

export type PasswordIssue = "tooShort" | "tooLong" | "weak";

/** First rule a candidate breaks, or null when the backend accepts it. */
export function validateNewPassword(value: string): PasswordIssue | null {
  if (value.length < NEW_PASSWORD_MIN_LENGTH) return "tooShort";
  if (value.length > NEW_PASSWORD_MAX_LENGTH) return "tooLong";
  if (!COMPLEXITY.test(value)) return "weak";
  return null;
}

type RandomSource = (array: Uint32Array) => Uint32Array;

const defaultRandom: RandomSource = (array) => crypto.getRandomValues(array);

/** Unbiased index in [0, max) by rejection sampling over 32 random bits. */
function randomIndex(max: number, random: RandomSource): number {
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buffer = new Uint32Array(1);
  for (;;) {
    const value = random(buffer)[0] ?? 0;
    if (value < limit) return value % max;
  }
}

function pick(chars: string, random: RandomSource): string {
  return chars.charAt(randomIndex(chars.length, random));
}

/**
 * A strong random password that always satisfies the backend rule: one
 * character of each class first, the rest from the whole alphabet, then a
 * Fisher-Yates shuffle. Uses `crypto.getRandomValues`, never `Math.random`.
 */
export function generatePassword(length = 16, random: RandomSource = defaultRandom): string {
  const size = Math.min(Math.max(length, NEW_PASSWORD_MIN_LENGTH), NEW_PASSWORD_MAX_LENGTH);
  const chars = [
    pick(LOWER, random),
    pick(UPPER, random),
    pick(DIGITS, random),
    pick(PASSWORD_SYMBOLS, random),
  ];
  while (chars.length < size) chars.push(pick(ALL, random));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1, random);
    [chars[i], chars[j]] = [chars[j] as string, chars[i] as string];
  }
  return chars.join("");
}
