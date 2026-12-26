/**
 * Les cartes rangées par matière (pur, testé dans tests/flashcard-decks.test.ts).
 *
 * Une carte ne porte pas de matière en base : elle porte sa SOURCE. On la
 * retrouve donc sans migration :
 *   — carte tirée d'un document  → la matière de ce document ;
 *   — carte copiée de l'app 9/9  → son étiquette « 9/9 · TM3 » et la matière
 *     « TM3 – … » créée par la même copie ;
 *   — le reste (chat, lacune, saisie) → « sans matière ».
 */

export const NO_SUBJECT = "none";

export interface CardRef {
  sourceType: string;
  sourceId: string | null;
  sourceLabel: string;
}
export interface DeckSubject {
  id: string;
  name: string;
  color: string;
}

/** Une fonction « carte → identifiant de matière », prête pour toute une liste. */
export function deckResolver(subjects: DeckSubject[], subjectOfDocument: Map<string, string | null>): (card: CardRef) => string {
  const known = new Set(subjects.map((s) => s.id));
  const byCode = new Map<string, string>();
  for (const s of subjects) {
    const code = s.name.split(" – ")[0]!.trim();
    if (code && !byCode.has(code)) byCode.set(code, s.id);
  }
  return (card) => {
    if (card.sourceType === "document" && card.sourceId) {
      const id = subjectOfDocument.get(card.sourceId);
      return id && known.has(id) ? id : NO_SUBJECT;
    }
    if (card.sourceType === "9sur9") {
      const code = card.sourceLabel.replace(/^9\/9 · /, "").trim();
      return byCode.get(code) ?? NO_SUBJECT;
    }
    return NO_SUBJECT;
  };
}

export interface Deck {
  /** Identifiant de la matière, ou "none". */
  key: string;
  name: string;
  color: string;
  total: number;
  due: number;
}

/** Les paquets non vides, dans l'ordre des matières ; « sans matière » à la fin. */
export function buildDecks(subjects: DeckSubject[], cards: { deck: string; due: boolean }[]): Deck[] {
  const counts = new Map<string, { total: number; due: number }>();
  for (const c of cards) {
    const n = counts.get(c.deck) ?? { total: 0, due: 0 };
    n.total++;
    if (c.due) n.due++;
    counts.set(c.deck, n);
  }
  return [...subjects, { id: NO_SUBJECT, name: "", color: "slate" }]
    .filter((s) => counts.has(s.id))
    .map((s) => ({ key: s.id, name: s.name, color: s.color, ...counts.get(s.id)! }));
}
