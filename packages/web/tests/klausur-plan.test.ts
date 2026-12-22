import { describe, expect, test } from "bun:test";

import { ALTKLAUSUREN, addDays, buildKlausurPlan, unitesDe, type PlanFach, type PlanReglages } from "../src/api/lib/klausur-plan";

/**
 * Le programme guidé jusqu'aux Klausuren.
 *
 * Ces tests ne jugent pas si le plan est « bon » — aucune méthode de révision
 * n'a de réponse absolue. Ils verrouillent les règles du plan écrit à la main
 * pour les neuf Klausuren, celles qu'une refonte casserait sans le dire :
 * trois blocs par jour, la veille d'un examen lui appartient, le samedi finit
 * par un bilan, et une matière disparaît une fois sa Klausur passée.
 */

const REGLAGES: PlanReglages = {
  start: "2027-01-04", // un lundi
  blocksPerDay: 3,
  daysPerWeek: 6,
  slots: ["08:30", "11:15", "15:00"],
};

const TM3: PlanFach = {
  id: "f-tm3",
  code: "TM3",
  name: "Technische Mechanik 3",
  examDate: "2027-02-10",
  chapters: [
    { title: "Cinématique du point", blocks: 3 },
    { title: "Kinetik du point", blocks: 4 },
    { title: "Arbeitssatz et Energiesatz", blocks: 4 },
    { title: "Schwingungen", blocks: 3 },
  ],
};

const ELK: PlanFach = {
  id: "f-elk",
  code: "ELK",
  name: "Elektronik",
  examDate: "2027-03-18",
  chapters: [
    { title: "Halbleiter und Diode", blocks: 2 },
    { title: "Operationsverstärker", blocks: 3 },
  ],
};

const jour = (p: ReturnType<typeof buildKlausurPlan>, date: string) => p.jours.find((j) => j.date === date)!;

describe("un chapitre devient des blocs", () => {
  test("le premier est le cours, le dernier est « seul », le milieu des exercices", () => {
    const u = unitesDe({ ...TM3, chapters: [{ title: "Torsion", blocks: 4 }] });
    expect(u.slice(0, 4).map((x) => x.kind)).toEqual(["cours", "exercices", "exercices", "seul"]);
    expect(u[1]!.part).toBe("2/4");
  });

  test("un chapitre d'un seul bloc est un cours, pas un « refais seul »", () => {
    const u = unitesDe({ ...TM3, chapters: [{ title: "Optik", blocks: 1 }] });
    expect(u[0]!.kind).toBe("cours");
    expect(u[0]!.part).toBe("");
  });

  test("les chapitres épuisés, il reste des Altklausuren", () => {
    const u = unitesDe({ ...TM3, chapters: [{ title: "Torsion", blocks: 1 }] });
    expect(u.filter((x) => x.kind === "altklausur")).toHaveLength(ALTKLAUSUREN);
  });
});

describe("la forme de la semaine", () => {
  const p = buildKlausurPlan([TM3, ELK], REGLAGES);

  test("trois blocs un mardi", () => {
    expect(jour(p, "2027-01-05").blocs).toHaveLength(3);
  });

  test("rien le dimanche", () => {
    const dimanche = jour(p, "2027-01-10");
    expect(dimanche.blocs).toHaveLength(0);
    expect(dimanche.repos).toBe(true);
  });

  test("le samedi finit par un bilan", () => {
    const samedi = jour(p, "2027-01-09");
    expect(samedi.blocs).toHaveLength(3);
    expect(samedi.blocs[2]!.kind).toBe("bilan");
    expect(samedi.blocs[0]!.kind).not.toBe("bilan");
  });

  test("les heures annoncées suivent les créneaux", () => {
    expect(jour(p, "2027-01-05").blocs.map((b) => b.slot)).toEqual(["08:30", "11:15", "15:00"]);
  });
});

describe("les Klausuren commandent", () => {
  const p = buildKlausurPlan([TM3, ELK], REGLAGES);

  test("le jour de la Klausur, aucun bloc, et l'examen est nommé", () => {
    const j = jour(p, "2027-02-10");
    expect(j.blocs).toHaveLength(0);
    expect(j.exam?.code).toBe("TM3");
  });

  test("les deux jours d'avant appartiennent à TM3", () => {
    for (const d of ["2027-02-08", "2027-02-09"]) {
      const codes = new Set(jour(p, d).blocs.filter((b) => b.kind !== "bilan").map((b) => b.code));
      expect([...codes]).toEqual(["TM3"]);
    }
  });

  test("après sa Klausur, TM3 ne revient plus", () => {
    const apres = p.jours.filter((j) => j.date > "2027-02-10").flatMap((j) => j.blocs);
    expect(apres.some((b) => b.code === "TM3")).toBe(false);
    expect(apres.some((b) => b.code === "ELK")).toBe(true);
  });

  test("tant que les deux sont en jeu, la plus chargée reçoit le plus de blocs", () => {
    // TM3 : 14 blocs de chapitres, ELK : 5. Le défaut qu'on empêche est de
    // servir les matières à tour de rôle, ce qui sous-sert la plus lourde.
    //
    // La mesure s'arrête à la Klausur de TM3 : après, ELK est seule en lice et
    // prend naturellement tous les blocs — un total sur tout le programme ne
    // mesurerait donc pas la rotation mais le calendrier.
    const avant = p.jours.filter((j) => j.date < "2027-02-10").flatMap((j) => j.blocs);
    const n = (code: string) => avant.filter((b) => b.code === code).length;
    expect(n("TM3")).toBeGreaterThan(n("ELK"));
  });

  test("jamais d'« Altklausur n° 47 » : passé les trois, on reprend les chapitres", () => {
    const toutes = p.jours.flatMap((j) => j.blocs).filter((b) => b.kind === "altklausur");
    const numeros = toutes.map((b) => Number(b.part.replace("n° ", "")));
    expect(Math.max(...numeros)).toBeLessThanOrEqual(ALTKLAUSUREN);
    expect(p.jours.flatMap((j) => j.blocs).some((b) => b.part === "reprise")).toBe(true);
  });
});

describe("le programme est stable et borné", () => {
  const p = buildKlausurPlan([TM3, ELK], REGLAGES);

  test("deux calculs donnent exactement les mêmes identifiants de bloc", () => {
    const a = buildKlausurPlan([TM3, ELK], REGLAGES).jours.flatMap((j) => j.blocs.map((b) => b.id));
    const b = buildKlausurPlan([TM3, ELK], REGLAGES).jours.flatMap((j) => j.blocs.map((b) => b.id));
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(a.length);
  });


  test("aucun jour de travail n'est vide avant la dernière Klausur", () => {
    // L'invariant que le plan doit tenir. Sans lui, une matière qui a tout vu
    // cesse d'être servie et le programme se vide — y compris juste avant
    // l'examen. Le test « les deux jours d'avant » ne l'attrape PAS : la
    // fenêtre de bourrage remplit ces deux jours-là quoi qu'il arrive.
    const vides = p.jours.filter((j) => !j.repos && !j.exam && j.blocs.length < 3);
    expect(vides.map((j) => j.date)).toEqual([]);
  });

  test("l'identifiant nomme le travail, pas le jour", () => {
    // L'étudiant écrit ses chapitres à la main, donc il les corrigera. Avec un
    // identifiant date_slot_code, ajouter un chapitre decalerait tout le
    // calendrier et effacerait TOUTES ses coches. Ici, « la 7e unite de TM3 »
    // reste la meme ligne, quel que soit le jour ou elle retombe.
    const avant = buildKlausurPlan([TM3, ELK], REGLAGES);
    const plus: PlanFach = { ...TM3, chapters: [{ title: "Statik rappel", blocks: 2 }, ...TM3.chapters] };
    const apres = buildKlausurPlan([plus, ELK], REGLAGES);

    const idsAvant = new Set(avant.jours.flatMap((j) => j.blocs).map((b) => b.id));
    const communs = apres.jours.flatMap((j) => j.blocs).filter((b) => idsAvant.has(b.id));
    expect(communs.length).toBeGreaterThan(50);
    // Le bilan, lui, EST attaché à son samedi : c'est le bilan de cette
    // semaine-là, pas une unité de travail qu'on retrouverait ailleurs.
    const travail = avant.jours.flatMap((j) => j.blocs).filter((b) => b.kind !== "bilan");
    expect(travail.some((b) => b.id.includes("2027-"))).toBe(false);
  });

  test("un jour chômé déclaré reste vide", () => {
    const p = buildKlausurPlan([TM3, ELK], { ...REGLAGES, rest: ["2027-01-06"] });
    expect(jour(p, "2027-01-06").blocs).toHaveLength(0);
  });

  test("aucune matière, aucun programme", () => {
    expect(buildKlausurPlan([], REGLAGES).jours).toHaveLength(0);
  });

  test("une matière sans chapitre est ignorée, pas inventée", () => {
    const vide: PlanFach = { ...ELK, id: "f-vide", code: "VIDE", chapters: [] };
    const p = buildKlausurPlan([TM3, vide], REGLAGES);
    expect(p.parFach["f-vide"]).toBeUndefined();
  });

  test("le programme s'arrête à la dernière Klausur", () => {
    const p = buildKlausurPlan([TM3, ELK], REGLAGES);
    expect(p.jours[p.jours.length - 1]!.date).toBe("2027-03-18");
    expect(addDays("2027-03-17", 1)).toBe("2027-03-18");
  });
});
