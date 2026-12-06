import { isMasterGuidesClubType, type ClubTypeIdentity } from "@/lib/clubs/club-type";

/** Official club-section logos shipped in `public/img/logos-secciones/`. */
const SECTION_LOGO_BASE = "/img/logos-secciones";

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/**
 * Logo of a club section from its club type (slug or name, any locale).
 * Ids are not a contract, so the type is matched by name. Null when unknown.
 */
export function resolveClubTypeLogoSrc(type: ClubTypeIdentity): string | null {
  if (isMasterGuidesClubType(type)) return `${SECTION_LOGO_BASE}/guias-mayores.png`;

  const tokens = [type.slug, type.name, type.label, type.code]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map(fold);

  if (tokens.some((token) => token.includes("aventur") || token.includes("adventur"))) {
    return `${SECTION_LOGO_BASE}/aventureros.png`;
  }
  if (
    tokens.some(
      (token) =>
        token.includes("conquist") || token.includes("pathfind") || token.includes("desbrav"),
    )
  ) {
    return `${SECTION_LOGO_BASE}/conquistadores.png`;
  }
  return null;
}
