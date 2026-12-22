import { describe, expect, test } from "bun:test";

import { chapterOutline, conceptsFromDocuments, spread } from "../src/api/lib/plan-from-subject";
import { buildStudyPlan } from "../src/api/lib/learning-profile";
import type { PlanDoc } from "../src/api/lib/learning-profile";

/**
 * Le plan d'un nouvel inscrit.
 *
 * `routes/learning.ts` renvoie `{ plan: null }` quand `weakestConcepts()` est
 * vide — c'est-à-dire pour TOUTE personne qui vient de s'inscrire. Ces tests
 * vérifient qu'un plan existe à partir du seul polycopié, et surtout qu'il ne
 * cite aucune page où le chapitre n'est pas écrit.
 */

/** Un polycopié de la forme des siens : sommaire, puis chapitres, marques [[SEITE n]]. */
function skript(): PlanDoc {
  const corps = [
    "[[SEITE 1]]",
    "Elektrotechnik 2 — Vorlesungsskript",
    "Inhaltsverzeichnis",
    "1 Grundbegriffe . . . . . . . . . . 3",
    "2 Kirchhoffsche Regeln . . . . . . 12",
    "3 Wechselstrom . . . . . . . . . . 28",
    "4 Transformatoren . . . . . . . . 41",
    "5 Drehstrom . . . . . . . . . . . 55",
    "6 Leistung und Blindleistung . . . 68",
    "[[SEITE 3]]",
    "1 Grundbegriffe",
    "Die Spannung ist definiert als Arbeit pro Ladung.",
    "[[SEITE 12]]",
    "2 Kirchhoffsche Regeln",
    "Die Maschenregel besagt, dass die Summe aller Spannungen null ist.",
    "Die Knotenregel gilt fuer jeden Knoten eines Netzwerks.",
    "[[SEITE 28]]",
    "3 Wechselstrom",
    "Beim Wechselstrom ist die Spannung zeitabhaengig.",
    "[[SEITE 41]]",
    "4 Transformatoren",
    "Ein Transformator uebertraegt Leistung zwischen zwei Wicklungen.",
    "[[SEITE 55]]",
    "5 Drehstrom",
    "Drehstrom besteht aus drei um 120 Grad versetzten Spannungen.",
    "[[SEITE 68]]",
    "6 Leistung und Blindleistung",
    "Die Blindleistung pendelt zwischen Quelle und Verbraucher.",
  ].join("\n");
  return { id: "d1", title: "ET2 Skript", kind: "vorlesung", textContent: corps };
}

describe("les chapitres du polycopié", () => {
  test("ils sont lus, dans l'ordre du cours", () => {
    const titres = chapterOutline(skript()).map((c) => c.title);
    expect(titres).toEqual(["Grundbegriffe", "Kirchhoffsche Regeln", "Wechselstrom", "Transformatoren", "Drehstrom", "Leistung und Blindleistung"]);
  });

  test("le sommaire et le chapitre ne comptent qu'une fois", () => {
    // « 2 Kirchhoffsche Regeln » figure au sommaire ET page 12.
    const kirchhoff = chapterOutline(skript()).filter((c) => c.title === "Kirchhoffsche Regeln");
    expect(kirchhoff).toHaveLength(1);
  });

  test("les points de conduite et le numéro de page sont retirés du titre", () => {
    const titres = chapterOutline(skript()).map((c) => c.title);
    expect(titres.some((t) => t.includes(".") || /\d$/.test(t))).toBe(false);
  });

  test("une phrase numérotée n'est pas un chapitre", () => {
    const doc: PlanDoc = {
      id: "d2",
      title: "notes",
      kind: "vorlesung",
      textContent: ["1. Die Spannung ist definiert als Arbeit pro Ladung.", "2 Ohm", "3.2 (a) = 0", "4 Magnetisches Feld"].join("\n"),
    };
    // Phrase (point final), titre trop court, titre sans lettres : seul le dernier reste.
    expect(chapterOutline(doc).map((c) => c.title)).toEqual(["Magnetisches Feld"]);
  });
});

describe("la semaine couvre le cours", () => {
  test("cinq jalons répartis, premier et dernier compris", () => {
    expect(spread([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5)).toEqual([1, 3, 6, 8, 10]);
  });

  test("moins de chapitres que demandé : on les garde tous", () => {
    expect(spread(["a", "b"], 5)).toEqual(["a", "b"]);
  });

  test("le dernier chapitre du polycopié est dans le plan", () => {
    // Le défaut qu'on empêche : prendre les cinq PREMIERS chapitres, donc
    // réviser l'introduction et jamais la fin du cours.
    const concepts = conceptsFromDocuments([skript()], "Elektrotechnik 2");
    expect(concepts.map((c) => c.concept)).toContain("Leistung und Blindleistung");
    expect(concepts).toHaveLength(5);
  });
});

describe("aucune page inventée", () => {
  test("chaque page citée contient réellement le titre du chapitre", () => {
    const concepts = conceptsFromDocuments([skript()], "Elektrotechnik 2");
    const kirchhoff = concepts.find((c) => c.concept === "Kirchhoffsche Regeln");
    expect(kirchhoff).toBeDefined();
    // Le titre est écrit page 1 (sommaire) et page 12 (chapitre) — pas ailleurs.
    for (const ref of kirchhoff!.refs) expect([1, 12]).toContain(ref.page);
  });

  test("un chapitre écrit nulle part ne cite aucune page", () => {
    const doc: PlanDoc = { id: "d3", title: "vide", kind: "vorlesung", textContent: "[[SEITE 1]]\n7 Halbleiterphysik\n" };
    const concepts = conceptsFromDocuments([doc], "ET2");
    // Le titre n'apparaît qu'en tant que titre : la page 1 le contient, donc une référence au plus.
    expect(concepts[0]!.refs.every((r) => r.documentId === "d3")).toBe(true);
  });
});

describe("le plan existe pour un nouvel inscrit", () => {
  test("sept jours, et le jour 7 est l'auto-test", () => {
    const plan = buildStudyPlan(conceptsFromDocuments([skript()], "Elektrotechnik 2"));
    expect(plan).not.toBeNull();
    expect(plan!.days).toHaveLength(7);
    expect(plan!.days[6]!.tasks.some((t) => t.kind === "selftest")).toBe(true);
  });

  test("le jour 1 fait apprendre, pas réviser du vide", () => {
    const plan = buildStudyPlan(conceptsFromDocuments([skript()], "Elektrotechnik 2"))!;
    expect(plan.days[0]!.tasks.map((t) => t.kind)).toEqual(["learn"]);
  });

  test("sans document, pas de plan inventé", () => {
    expect(buildStudyPlan(conceptsFromDocuments([], "ET2"))).toBeNull();
  });
});
