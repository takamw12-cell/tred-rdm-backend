import { conceptPages, MAX_PLAN_CONCEPTS, type PlanConcept, type PlanDoc } from "./learning-profile";
import { START_SCORE } from "./concept-mastery";

/**
 * Le plan d'une MATIÈRE, pour qui n'a pas encore d'historique (2026-12-22).
 *
 * `routes/learning.ts` construit le plan à partir de `weakestConcepts()` : les
 * concepts que l'étudiant a déjà ratés avec le tuteur. Un nouvel inscrit n'en a
 * aucun, la route renvoie `{ plan: null }`, et il ne voit RIEN — c'est-à-dire
 * exactement la personne qu'il faudrait retenir.
 *
 * Ici le plan part des documents du Fach : les chapitres du polycopié
 * deviennent les concepts de la semaine. Aucun modèle de langage n'est appelé,
 * et les pages passent par `conceptPages()`, donc une page citée est une page
 * où le titre est réellement écrit — jamais une page inventée.
 *
 * La maîtrise reste prioritaire : dès que l'étudiant a des concepts fragiles,
 * ce sont eux qui font le plan. Ceci est le point de départ, pas un remplaçant.
 */

/** Un chapitre lu dans le polycopié. */
export interface Chapter {
  /** « 3 » ou « 3.2 ». */
  number: string;
  title: string;
  /** La page où le titre apparaît ; `null` pour un document sans marques. */
  page: number | null;
}

/** Un titre plus long que ça est une phrase, pas un intitulé de chapitre. */
const MAX_TITLE = 70;
/** Moins que ça, ce n'est pas un titre (« 3.2 a) »). */
const MIN_TITLE = 4;

/**
 * Une ligne de titre : un numéro (« 3 », « 3.2 », « 3.2.1 »), puis l'intitulé.
 * Les points de conduite d'un sommaire (« Kirchhoff .... 42 ») sont retirés,
 * et le numéro de page qui les suit avec eux.
 */
const HEADING = /^\s{0,8}(\d{1,2}(?:\.\d{1,2}){0,2})[.)]?\s+(\S.*?)\s*$/;

/** Le repliement de comparaison : deux fois le même chapitre ne compte qu'une. */
const fold = (s: string) => s.toLowerCase().replace(/[^a-z0-9äöüß]+/g, " ").trim();

function cleanTitle(raw: string): string | null {
  // Sommaire : « Kirchhoffsche Regeln . . . . . 42 » → « Kirchhoffsche Regeln ».
  const title = raw.replace(/[.\u00b7\s]{4,}\d{1,4}\s*$/, "").replace(/\s+/g, " ").trim();
  if (title.length < MIN_TITLE || title.length > MAX_TITLE) return null;
  // Une phrase finit par un point ou une virgule ; un titre, non.
  if (/[.,;:]$/.test(title)) return null;
  // Il faut de vraies lettres : « 3.2 (a) = 0 » n'est pas un chapitre.
  if ((title.match(/[A-Za-zÄÖÜäöüß]/g)?.length ?? 0) < MIN_TITLE) return null;
  return title;
}

/**
 * Les chapitres d'un document, dans l'ordre du texte. Un titre vu deux fois
 * (sommaire puis chapitre) n'est gardé qu'une fois, à sa PREMIÈRE apparition :
 * le sommaire donne le bon libellé, le corps donne parfois une coupure de ligne.
 */
export function chapterOutline(doc: PlanDoc, max = 60): Chapter[] {
  const text = doc.textContent ?? "";
  const out: Chapter[] = [];
  const seen = new Set<string>();
  let page: number | null = null;

  for (const line of text.split(/\r?\n/)) {
    const mark = /^\s*\[\[SEITE (\d+)\]\]/.exec(line);
    if (mark) {
      page = Number(mark[1]);
      continue;
    }
    const m = HEADING.exec(line);
    if (!m) continue;
    const title = cleanTitle(m[2] ?? "");
    if (!title) continue;
    const key = fold(title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ number: m[1] ?? "", title, page });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * `count` chapitres répartis sur TOUT le document, pas les premiers.
 *
 * Les cinq premiers chapitres d'un polycopié sont l'introduction et les
 * rappels. Une semaine de révision qui s'arrête là ne prépare à rien ; on
 * prend donc des jalons régulièrement espacés, premier et dernier compris.
 */
export function spread<T>(items: readonly T[], count: number): T[] {
  if (items.length <= count) return [...items];
  if (count <= 1) return items.length ? [items[0]!] : [];
  const step = (items.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => items[Math.round(i * step)]!);
}

/**
 * Les concepts de la semaine, lus dans les documents d'un Fach.
 *
 * Le score vaut `START_SCORE` : on ne sait rien, ce n'est pas « fragile ».
 * `buildStudyPlan` trie par score croissant — à score égal l'ordre du cours est
 * conservé, et la semaine suit donc le polycopié.
 */
export function conceptsFromDocuments(docs: readonly PlanDoc[], topic: string, max = MAX_PLAN_CONCEPTS): PlanConcept[] {
  // Le cours d'abord : une annale n'a pas de chapitres, elle a des exercices.
  const cours = docs.filter((d) => d.kind === "vorlesung");
  const source = cours.length ? cours : docs;

  const chapters: Chapter[] = [];
  const seen = new Set<string>();
  for (const doc of source) {
    for (const c of chapterOutline(doc)) {
      const key = fold(c.title);
      if (seen.has(key)) continue;
      seen.add(key);
      chapters.push(c);
    }
  }

  return spread(chapters, max).map((c) => ({
    concept: c.title,
    topic,
    score: START_SCORE,
    errors: [],
    // Les pages réelles, par la même fonction que le plan de maîtrise.
    refs: conceptPages(docs, c.title),
  }));
}
