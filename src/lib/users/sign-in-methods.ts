/**
 * What the Contraseña row of a person shows, from `sign_in_methods` of the
 * detail (`password` first, then social providers such as `google`, `apple`).
 *
 * - `reset`: the person has a password, so it can be replaced. Also when the
 *   backend does not send the list yet (unknown): the reset then explains
 *   itself if it does not apply.
 * - `social`: no password, they sign in with these providers (display names).
 * - `noMethod`: no password and no provider on record.
 */
export type PasswordRowState =
  | { kind: "reset" }
  | { kind: "social"; providers: string[] }
  | { kind: "noMethod" };

const PROVIDER_NAMES: Record<string, string> = {
  google: "Google",
  apple: "Apple",
};

export function providerDisplayName(provider: string): string {
  const known = PROVIDER_NAMES[provider];
  if (known) return known;
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

export function passwordRowStateOf(
  methods: readonly string[] | undefined,
): PasswordRowState {
  if (methods === undefined || methods.includes("password")) return { kind: "reset" };
  const providers = methods.filter((method) => method.trim() !== "").map(providerDisplayName);
  return providers.length > 0 ? { kind: "social", providers } : { kind: "noMethod" };
}
