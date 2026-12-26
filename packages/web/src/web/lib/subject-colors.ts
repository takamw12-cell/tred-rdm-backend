/** Les six teintes d'un Fach (api/routes/subjects.ts › SUBJECT_COLORS), en classes écrites en entier pour Tailwind. */
const SUBJECT_TONE: Record<string, { dot: string; edge: string; top: string }> = {
  slate: { dot: "bg-slate-500", edge: "border-l-slate-500", top: "border-t-slate-500" },
  blue: { dot: "bg-blue-500", edge: "border-l-blue-500", top: "border-t-blue-500" },
  green: { dot: "bg-emerald-500", edge: "border-l-emerald-500", top: "border-t-emerald-500" },
  amber: { dot: "bg-amber-500", edge: "border-l-amber-500", top: "border-t-amber-500" },
  violet: { dot: "bg-cyan-600", edge: "border-l-cyan-600", top: "border-t-cyan-600" },
  rose: { dot: "bg-rose-500", edge: "border-l-rose-500", top: "border-t-rose-500" },
};
export const subjectTone = (color: string | undefined) => SUBJECT_TONE[color ?? "slate"] ?? SUBJECT_TONE.slate!;

/** « TM3 – Technische Mechanik 3 » → le code court et le nom ; sans code, le nom sert des deux côtés. */
export function splitSubjectName(name: string): { code: string; label: string } {
  const at = name.indexOf(" – ");
  return at > 0 ? { code: name.slice(0, at), label: name.slice(at + 3) } : { code: name, label: name };
}
