import { describe, expect, it } from "vitest";
import { buildNotices, firstName } from "./notice-texts";

describe("buildNotices", () => {
  it("is empty when nobody is marked", () => {
    expect(buildNotices({ invested: [], rejected: [], actor: "Mateo" })).toEqual([]);
  });

  it("mirrors the backend texts for an investiture without comment", () => {
    const [person, board] = buildNotices({
      invested: [{ name: "Salomé Ríos", comment: "" }],
      rejected: [],
      actor: "Ptr. Ruiz",
    });
    expect(person).toMatchObject({
      id: "invested-person",
      title: "Investidura autorizada",
      body: "El camino rindió fruto. Ya estás investido, y esta noticia es para celebrarla.",
      count: 1,
      sampleName: "Salomé Ríos",
    });
    expect(board.id).toBe("invested-board");
    expect(board.body).toBe(
      "Llegó una buena noticia: la investidura fue autorizada. Celebramos con estas personas: Salomé Ríos. Autorizó: Ptr. Ruiz.",
    );
  });

  it("adds the typed comments to both notices and shows a commented person as the example", () => {
    const [person, board] = buildNotices({
      invested: [
        { name: "Ana Paz", comment: "  " },
        { name: "Beto Luna", comment: " Bien hecho " },
        { name: "Caro Sol", comment: "Gracias" },
      ],
      rejected: [],
      actor: "Mateo",
    });
    expect(person.sampleName).toBe("Beto Luna");
    expect(person.count).toBe(3);
    expect(person.body).toBe(
      "El camino rindió fruto. Ya estás investido, y esta noticia es para celebrarla. Comentario de Mateo: «Bien hecho»",
    );
    expect(board.body).toBe(
      "Llegó una buena noticia: la investidura fue autorizada. Celebramos con estas personas: Ana Paz, Beto Luna, Caro Sol. Autorizó: Mateo. Comentario: Beto Luna: «Bien hecho»; Caro Sol: «Gracias».",
    );
  });

  it("rejections never carry the reason", () => {
    const notices = buildNotices({
      invested: [],
      rejected: [{ name: "Dani Mar" }, { name: "Eli Sur" }],
      actor: "Mateo",
    });
    expect(notices.map((notice) => notice.id)).toEqual(["rejected-person", "rejected-board"]);
    expect(notices[0].body).toBe("Falta de requisitos para investidura.");
    expect(notices[1].body).toBe(
      "La investidura no fue autorizada. Dani Mar. Decidió: Mateo. Eli Sur. Decidió: Mateo.",
    );
    expect(notices[1].count).toBe(2);
  });

  it("builds the four notices when both outcomes are marked", () => {
    const notices = buildNotices({
      invested: [{ name: "Ana Paz", comment: "" }],
      rejected: [{ name: "Dani Mar" }],
      actor: "Mateo",
    });
    expect(notices.map((notice) => notice.id)).toEqual([
      "invested-person",
      "invested-board",
      "rejected-person",
      "rejected-board",
    ]);
  });
});

describe("firstName", () => {
  it("takes the first word", () => {
    expect(firstName("Salomé Ríos Pérez")).toBe("Salomé");
    expect(firstName("  Ana ")).toBe("Ana");
  });
});
