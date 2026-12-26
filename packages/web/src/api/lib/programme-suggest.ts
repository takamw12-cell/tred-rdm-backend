import { chapterOutline } from "./plan-from-subject";

/**
 * Le programme PROPOSÉ à partir des cours déposés (26 déc. 2026).
 *
 * Pur, sans modèle de langage : aucun coût, et rien d'inventé — chaque chapitre
 * proposé EST un document de l'étudiant (ou un titre écrit dedans). Il valide,
 * il décoche, et c'est lui qui donne les dates d'examen.
 *
 * ── La règle : un fichier de cours = un chapitre ──────────────────────────
 *
 * Mesuré sur les neuf matières du fondateur : les professeurs publient un PDF
 * par chapitre (« 03_Nietverbindung_2021.pdf », « TM3_KAP_04_Vers_2.4.pdf »,
 * « V05.pdf »). Chercher des titres numérotés DANS ces diapositives donne des
 * dates (« 30 September 2021 | 3 »). Ce n'est utile que pour un polycopié
 * unique.
 *
 * Le titre vient de la première page quand elle le dit clairement, sinon du nom
 * du fichier nettoyé, sinon « Kapitel n ».
 */

/** La « matière » des cours pas encore rangés : aucune ligne en base, le programme garde `subjectId` vide. */
export const UNSORTED = "none";

export const MAX_CODE = 20;
/** Le nom court d'une matiere : des mots entiers, jamais « cours-test-w ». */
export function shortCode(name: string): string {
  const full = name.trim();
  if (full.length <= MAX_CODE) return full;
  const words = full.slice(0, MAX_CODE + 1).replace(/[\s\-_–,.:;/(&]+[^\s\-_–,.:;/(&]*$/, "").trim();
  return words && words.length <= MAX_CODE ? words : `${full.slice(0, MAX_CODE - 1)}…`;
}

export interface SuggestDoc {
  id: string;
  title: string;
  pageCount: number;
  /** Le début du texte (la première page suffit). */
  head: string;
}
export interface SuggestedChapter {
  title: string;
  blocks: number;
  documentId: string;
  /** Coché d'office. Faux : introduction, fiche, doublon — montré, mais décoché. */
  keep: boolean;
}

const MONTH = /januar|februar|märz|april|mai\b|juni|juli|august|september|oktober|november|dezember|january|march|october|december/i;
/** Ce qui n'est pas un chapitre : on le montre décoché, on ne le cache pas. */
const NOT_A_CHAPTER = /vorstellung|merkblatt|planung|zeichenger|selbststudium|mitschrift|zusammenfassung|formelsammlung|organisat|ablauf|syllabus|summary|cheat ?sheet/i;

/** Le nom du fichier, sans l'emballage : « Microsoft PowerPoint - », version, année, « mit Notizen »… */
export function cleanFileTitle(raw: string): string {
  return raw
    .replace(/\.(pdf|pptx?|docx?|xlsx?)\b/gi, " ")
    .replace(/Microsoft (PowerPoint|Word|Excel)\s*-\s*/gi, " ")
    .replace(/[()]/g, " ")
    .replace(/_/g, " ")
    .replace(/\bin Vorbereitung.*$/i, " ")
    .replace(/\b(mit Notizen|ohne obsolete Folien|Entwurf|fertig|neu|final|Kopie|copy)\b/gi, " ")
    .replace(/\bVers(ion)?\.?\s*\d+(\.\d+)*\b/gi, " ")
    .replace(/\bV\d+\.\d+\b/gi, " ")
    .replace(/\b(WiSe|SoSe|WS|SS)\b(\s*\d{2,4}([/-]\d{2,4})?)?/gi, " ")
    .replace(/\b(20\d{2}|\d{6})\b/g, " ")
    // « V01 » en tête est un numéro de cours ; en fin de nom, une version.
    .replace(/(\S.*\S)\s+V\d{1,2}\b/i, "$1")
    .replace(/\s*[-–.]\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Le numéro du chapitre, pour l'ordre : « Kapitel 3.4 » → 3.4, « V05 » → 5, « 03 Energie » → 3. */
export function chapterNumber(raw: string): number | null {
  const name = raw.replace(/[()_]/g, " ").replace(/Microsoft (PowerPoint|Word)\s*-\s*/i, "");
  const m = /\bKap(?:itel)?\.?\s*(\d{1,2})(?:\.(\d{1,2}))?/i.exec(name) ?? /^\s*(\d{1,2})[a-z]?(?=[\s.-])/i.exec(name) ?? /(?:^|\s)V(?:orlesung)?\s*(\d{1,2})\b/i.exec(name);
  if (!m) return null;
  return Number(m[1]) + (m[2] ? Number(m[2]) / 100 : 0);
}

const letters = (s: string) => s.match(/\p{L}/gu)?.length ?? 0;
const goodTitle = (s: string | undefined): s is string => !!s && s.length <= 110 && letters(s) >= 4 && !MONTH.test(s) && !/[|©@]|https?:/.test(s);
const tidy = (s: string) => s.replace(/\s+/g, " ").replace(/\s*[-–]\s*$/, "").trim();

/** Le titre écrit sur la première page — et la ligne qui le suit, pour départager deux homonymes. */
export function headTitle(head: string): { title: string; next: string } | null {
  const lines = head
    .replace(/\[\[SEITE \d+\]\]/g, "")
    .split(/\r?\n/)
    .map(tidy)
    .filter(Boolean)
    .slice(0, 14);
  const at = (i: number) => ({ title: lines[i]!, next: lines[i + 1] ?? "" });
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!;
    // « 3. Vorlesung » ou « Vorlesungsskript – Kap. 4 » : le titre est la ligne d'après.
    if (/^\d{1,2}\.\s*Vorlesung$/i.test(l) && goodTitle(lines[i + 1])) return at(i + 1);
    const kap = /\bKap(?:itel)?\.?\s*(\d{1,2})$/i.exec(l);
    if (kap && goodTitle(lines[i + 1])) {
      // « Kapitel 3 / 3. Transistoren » : le numéro répété tombe. « 1. Hauptsatz » du cours 3 garde le sien.
      const t = at(i + 1);
      return { ...t, title: t.title.replace(new RegExp(`^0?${Number(kap[1])}\\.\\s+`), "") };
    }
    // « Kapitel 2 - Dioden »
    const k = /^Kapitel\s+\d{1,2}\s*[-–:]\s*(.+)$/i.exec(l);
    if (k && goodTitle(k[1])) return { title: tidy(k[1]!), next: lines[i + 1] ?? "" };
    // « 03. Kinematik des Starrkörpers »
    const n = /^\d{1,2}\.\s+(\p{Lu}.+)$/u.exec(l);
    if (n && goodTitle(n[1])) return { title: tidy(n[1]!), next: lines[i + 1] ?? "" };
  }
  return null;
}

/** Combien de blocs de 2 h 15 : d'après le nombre de pages, jamais plus de quatre. */
export const blocksForPages = (pages: number): number => (pages <= 25 ? 1 : pages <= 60 ? 2 : pages <= 100 ? 3 : 4);

const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "");

function titleOf(doc: SuggestDoc, subject: string): { title: string; next: string } {
  const file = cleanFileTitle(doc.title);
  // « Kapitel 3.1 - 3.3 » : le même chapitre sur plusieurs fichiers, la plage les distingue.
  const span = /\bKap(?:itel)?\.?\s*(\d{1,2}\.\d{1,2})\s*[-–]\s*(\d{1,2}\.\d{1,2})/i.exec(file);
  const suffix = span ? ` (${span[1]} – ${span[2]})` : "";
  const read = headTitle(doc.head);
  if (read) return { title: `${read.title}${suffix}`, next: read.next };
  if (span) return { title: `Kapitel ${span[1]} – ${span[2]}`, next: "" };
  const words = file
    .replace(/^\s*\d{1,2}[a-z]?[\s.-]+/i, "")
    .replace(/^[A-Z]{2,4}\d?\s+(?=(V\d|KAP|Vorlesung))/i, "")
    .replace(/^V\d{1,2}(\s+\d{1,2})?\b/i, "")
    .replace(/\bKAP(itel)?\.?\s*\d{1,2}\b/gi, "")
    .replace(/\bVorlesung\b/gi, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s.–-]+|[\s.–-]+$/g, "");
  if (letters(words) >= 4 && fold(words) !== fold(subject)) return { title: words, next: "" };
  const n = chapterNumber(doc.title);
  return { title: n === null ? file || doc.title : `Kapitel ${Math.floor(n)}`, next: "" };
}

/** Les chapitres proposés pour une matière, dans l'ordre du cours. */
export function suggestChapters(docs: readonly SuggestDoc[], subject = ""): SuggestedChapter[] {
  const rows = docs
    .map((d) => ({ d, n: chapterNumber(d.title), ...titleOf(d, subject) }))
    .sort((a, b) => (a.n ?? 999) - (b.n ?? 999) || a.d.title.localeCompare(b.d.title, "de", { numeric: true }));

  // Deux fichiers au même titre : la ligne suivante les distingue (« 1. Hauptsatz… » geschlossene / offene Systeme).
  const count = new Map<string, number>();
  for (const r of rows) count.set(fold(r.title), (count.get(fold(r.title)) ?? 0) + 1);
  for (const r of rows) if ((count.get(fold(r.title)) ?? 0) > 1 && goodTitle(r.next) && !/^\w+:/.test(r.next)) r.title = `${r.title} – ${r.next}`;

  // Toujours le même titre : deux versions du même cours. La dernière reste cochée.
  const last = new Map(rows.map((r, i) => [fold(r.title), i]));
  return rows.map((r, i) => ({
    title: r.title.slice(0, 160),
    blocks: blocksForPages(r.d.pageCount),
    documentId: r.d.id,
    keep: r.n !== 0 && !NOT_A_CHAPTER.test(r.d.title) && !NOT_A_CHAPTER.test(r.title) && last.get(fold(r.title)) === i,
  }));
}

/**
 * Un polycopié unique : ses chapitres de premier niveau, si on les lit vraiment
 * (au moins trois, numérotés 1, 2, 3…). Sinon `null` : le document entier reste
 * un seul chapitre, plutôt qu'un faux sommaire.
 */
export function chaptersInside(doc: { id: string; title: string; kind: string; pageCount: number; textContent: string | null }): SuggestedChapter[] | null {
  const seen: { title: string; page: number }[] = [];
  for (const c of chapterOutline({ id: doc.id, title: doc.title, kind: doc.kind, textContent: doc.textContent ?? "" }, 400)) {
    if (Number(c.number) === seen.length + 1 && !c.number.includes(".") && c.page !== null && !MONTH.test(c.title)) seen.push({ title: c.title, page: c.page });
  }
  if (seen.length < 3) return null;
  // Un sommaire met tous les titres sur une ou deux pages : la longueur des chapitres est alors inconnue.
  const spread = new Set(seen.map((s) => s.page)).size > seen.length / 2;
  const mean = doc.pageCount / seen.length;
  return seen.slice(0, 60).map((s, i) => ({
    title: s.title,
    blocks: blocksForPages(spread ? (seen[i + 1]?.page ?? doc.pageCount + 1) - s.page : mean),
    documentId: doc.id,
    keep: true,
  }));
}
