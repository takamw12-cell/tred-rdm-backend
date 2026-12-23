/**
 * Les règles pures de la copie 9/9 → TRED (testées dans tests/import-9sur9.test.ts).
 * Rien ici ne parle au réseau ni à la base.
 */

export type DocKind = "vorlesung" | "uebung" | "klausur" | "other";

/** Les sortes de fichiers de 9/9 → celles de TRED. */
export function docKindOf(kind: string | null | undefined): DocKind {
  switch ((kind ?? "").toLowerCase()) {
    case "skript":
      return "vorlesung";
    case "uebung":
      return "uebung";
    case "altklausur":
      return "klausur";
    default:
      return "other";
  }
}

/** « Microsoft PowerPoint - TM3_Uebung_Kap_1.pptx.pdf » → « TM3_Uebung_Kap_1 ». */
export function cleanTitle(name: string): string {
  return (
    name
      .replace(/^Microsoft (PowerPoint|Word) - /i, "")
      .replace(/(\.(pptx?|docx?))?\.pdf$/i, "")
      .replace(/\.(pptx?|docx?)$/i, "")
      .trim()
      .slice(0, 300) || "Dokument"
  );
}

/**
 * Le texte des pages de 9/9, au format de TRED : un marqueur [[SEITE n]] par
 * page, pour que le tuteur cite la bonne page (lib/extract.ts fait pareil).
 */
export function joinPages(pages: readonly { page: number; content: string | null }[]): string {
  return [...pages]
    .sort((a, b) => a.page - b.page)
    .map((p) => `[[SEITE ${p.page}]]\n${(p.content ?? "").trim()}`)
    .join("\n\n")
    .trim();
}

/** Le nom du Fach dans TRED : « TM3 – Technische Mechanik 3 ». */
export function subjectNameOf(s: { code?: unknown; nameDe?: unknown; id: string }): string {
  const code = typeof s.code === "string" ? s.code.trim() : "";
  const name = typeof s.nameDe === "string" ? s.nameDe.trim() : "";
  if (code && name) return `${code} – ${name}`.slice(0, 120);
  return (name || code || s.id).slice(0, 120);
}

export const NEUF_SEMESTER_NAME = "Révisions 9/9";
export const NEUF_COLORS = ["blue", "green", "amber", "violet", "rose", "slate"] as const;
