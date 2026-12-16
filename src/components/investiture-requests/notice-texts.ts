// What the people and the club board receive when decisions are confirmed.
// The texts mirror the backend one to one, so the preview never promises more
// or less than what goes out:
//   sacdia-backend/src/investiture-requests/investiture-communications.rules.ts
//   (INVESTITURE_PERSON_*_TEXT and the board bodies of the result drafts).
// The notices are sent in Spanish whatever the panel's language is: only the
// labels around them are translated, never these strings.

export const INVESTITURE_PERSON_INVESTED_TEXT =
  "El camino rindió fruto. Ya estás investido, y esta noticia es para celebrarla.";
export const INVESTITURE_PERSON_REJECTED_TEXT = "Falta de requisitos para investidura.";
export const INVESTITURE_INVESTED_TITLE = "Investidura autorizada";
export const INVESTITURE_REJECTED_TITLE = "Investidura no autorizada";

export type NoticeId = "invested-person" | "invested-board" | "rejected-person" | "rejected-board";

export type Notice = {
  id: NoticeId;
  title: string;
  body: string;
  /** People the notice goes out for (one notice per person, or one for the board). */
  count: number;
  /** Whose notice is shown as the example for the whole group. */
  sampleName: string;
};

export type NoticeInput = {
  invested: ReadonlyArray<{ name: string; comment: string }>;
  rejected: ReadonlyArray<{ name: string }>;
  /** Who confirms: the viewer's name. */
  actor: string;
};

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** The notices of one confirmation, rebuilt from the marks and the typed comments. */
export function buildNotices({ invested, rejected, actor }: NoticeInput): Notice[] {
  const notices: Notice[] = [];

  if (invested.length > 0) {
    const withComment = invested.filter((person) => person.comment.trim() !== "");
    const sample = withComment[0] ?? invested[0];
    const sampleComment = sample.comment.trim();
    notices.push({
      id: "invested-person",
      title: INVESTITURE_INVESTED_TITLE,
      body: sampleComment
        ? `${INVESTITURE_PERSON_INVESTED_TEXT} Comentario de ${actor}: «${sampleComment}»`
        : INVESTITURE_PERSON_INVESTED_TEXT,
      count: invested.length,
      sampleName: sample.name,
    });

    const comments = withComment.map((person) => `${person.name}: «${person.comment.trim()}»`);
    notices.push({
      id: "invested-board",
      title: INVESTITURE_INVESTED_TITLE,
      body: `Llegó una buena noticia: la investidura fue autorizada. Celebramos con estas personas: ${invested
        .map((person) => person.name)
        .join(", ")}. Autorizó: ${actor}.${comments.length > 0 ? ` Comentario: ${comments.join("; ")}.` : ""}`,
      count: invested.length,
      sampleName: sample.name,
    });
  }

  if (rejected.length > 0) {
    notices.push({
      id: "rejected-person",
      title: INVESTITURE_REJECTED_TITLE,
      body: INVESTITURE_PERSON_REJECTED_TEXT,
      count: rejected.length,
      sampleName: rejected[0].name,
    });
    notices.push({
      id: "rejected-board",
      title: INVESTITURE_REJECTED_TITLE,
      body: `La investidura no fue autorizada. ${rejected
        .map((person) => `${person.name}. Decidió: ${actor}.`)
        .join(" ")}`,
      count: rejected.length,
      sampleName: rejected[0].name,
    });
  }

  return notices;
}
