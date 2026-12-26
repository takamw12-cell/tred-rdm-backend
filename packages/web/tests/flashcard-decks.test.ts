import { describe, expect, test } from "bun:test";
import { buildDecks, deckResolver, NO_SUBJECT } from "../src/api/lib/flashcard-decks";
import { newCardSchedule, previewDays, reviewCard, reviewCardGraded } from "../src/api/lib/flashcards";

const subjects = [
  { id: "a", name: "TM3 – Technische Mechanik 3", color: "blue" },
  { id: "b", name: "Physik", color: "green" },
];
const now = new Date("2026-12-26T10:00:00Z");

describe("cartes par matière", () => {
  const deck = deckResolver(subjects, new Map([["d1", "b"], ["d2", null], ["d3", "matiere-d-un-autre"]]));
  test("une carte de document suit la matière du document", () => {
    expect(deck({ sourceType: "document", sourceId: "d1", sourceLabel: "x" })).toBe("b");
    expect(deck({ sourceType: "document", sourceId: "d2", sourceLabel: "x" })).toBe(NO_SUBJECT);
    expect(deck({ sourceType: "document", sourceId: "d3", sourceLabel: "x" })).toBe(NO_SUBJECT);
  });
  test("une carte de 9/9 retrouve sa matière par le code", () => {
    expect(deck({ sourceType: "9sur9", sourceId: "c", sourceLabel: "9/9 · TM3" })).toBe("a");
    expect(deck({ sourceType: "9sur9", sourceId: "c", sourceLabel: "9/9 · TM" })).toBe(NO_SUBJECT);
  });
  test("les paquets vides ne s'affichent pas, « sans matière » vient en dernier", () => {
    const decks = buildDecks(subjects, [{ deck: NO_SUBJECT, due: true }, { deck: "a", due: true }, { deck: "a", due: false }]);
    expect(decks.map((d) => [d.key, d.total, d.due])).toEqual([["a", 2, 1], [NO_SUBJECT, 1, 1]]);
  });
});

describe("quatre notes, comme dans 9/9", () => {
  const vue = { intervalDays: 10, easeFactor: 2.5, reviews: 3, lapses: 0 };
  test("« À revoir » et « Bien » gardent la règle à deux boutons", () => {
    for (const c of [vue, newCardSchedule(now)]) {
      expect(reviewCardGraded(c, 1, now)).toEqual(reviewCard(c, false, now));
      expect(reviewCardGraded(c, 3, now)).toEqual(reviewCard(c, true, now));
    }
  });
  test("l'intervalle grandit toujours avec la note", () => {
    for (const intervalDays of [0, 1, 2, 10, 200, 365]) {
      const d = previewDays({ ...vue, intervalDays }, now);
      expect(d[1]).toBeLessThanOrEqual(d[2]);
      expect(d[2]).toBeLessThanOrEqual(d[3]);
      expect(d[3]).toBeLessThanOrEqual(d[4]);
      expect(d[4]).toBeLessThanOrEqual(365);
    }
    expect(previewDays(vue, now)).toEqual({ 1: 1, 2: 12, 3: 25, 4: 33 });
  });
});
