/** Marks clubs and people, which the API already matched. */
export const RECORD_VALUE_PREFIX = "record:";

function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/**
 * Filter of the global search. cmdk's own filter accepts letters scattered
 * over the text, so "aguilas" listed "Geografía · Uniones a iglesias" above the
 * club; here every word has to appear, ignoring accents and case. Pages named
 * like the query go first, then clubs and people, then pages matched by group.
 */
export function scoreSearchItem(value: string, search: string, keywords: string[] = []): number {
  if (value.startsWith(RECORD_VALUE_PREFIX)) return 0.8;
  const words = fold(search).split(/\s+/).filter(Boolean);
  const matches = (text: string) => words.every((word) => text.includes(word));
  if (matches(fold(keywords.join(" ")))) return 1;
  return matches(fold(value)) ? 0.5 : 0;
}
