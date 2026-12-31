import { describe, expect, it } from "vitest";

import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import fr from "../../../messages/fr.json";
import ptBR from "../../../messages/pt-BR.json";

/** UI words «Progreso anual» never uses: no places, no ranking (DS, plan §3.5). */
const BANNED = /\b(ranking|rankings|clasificaci\w*|classement\w*|classifica\w*|posici[oó]n|puesto|position|place)\b/i;

function values(node: unknown): string[] {
  if (typeof node === "string") return [node];
  if (node && typeof node === "object") return Object.values(node).flatMap(values);
  return [];
}

describe("«Progreso anual» copy", () => {
  it.each([
    ["es", es],
    ["en", en],
    ["fr", fr],
    ["pt-BR", ptBR],
  ])("%s says progress, never ranking or places", (_locale, messages) => {
    const texts = values(messages.evaluation.progress.annual);
    expect(texts.length).toBeGreaterThan(100);
    expect(texts.filter((text) => BANNED.test(text))).toEqual([]);
  });

  it("has no orphan namespaces of the old ranking pages left", () => {
    expect(es).not.toHaveProperty("rankings");
    expect(es.annual_folders).not.toHaveProperty("rankingsClientPage");
    expect(es.annual_folders).not.toHaveProperty("pageRankings");
    expect(es.evaluation.progress).not.toHaveProperty("section");
  });
});
