/**
 * Les calculs d'affichage de « Mein Klausurplan » (pages/programme.tsx).
 *
 * Le serveur rend des JOURS et des BLOCS (api/lib/klausur-plan.ts). L'écran,
 * lui, montre ce que l'app de révision 9/9 du fondateur montre déjà : des
 * compte à rebours par matière, une journée minutée avec ses pauses, la charge
 * qui reste par matière et par semaine, et un fichier pour le calendrier du
 * téléphone.
 *
 * Tout est pur ici : ni horloge, ni réseau, ni React. La date du jour et
 * l'heure sont des PARAMÈTRES, donc ces fonctions se testent sans attendre
 * février (tests/programme-vue.test.ts).
 */

/** Un bloc dure 2 h 15 : la règle du plan écrit à la main (klausur-plan.ts). */
export const DUREE_BLOC_MIN = 135;

/** Au-delà d'une heure entre deux blocs, ce n'est plus une pause : c'est le repas. */
export const SEUIL_REPAS_MIN = 60;

export type VueBloc = {
  id: string;
  date: string;
  slot: string;
  fachId: string;
  code: string;
  kind: string;
  title: string;
  part: string;
};

export type VueJour = {
  date: string;
  exam: { fachId: string; code: string; name: string } | null;
  blocs: VueBloc[];
  repos: boolean;
};

export type VueFach = { id: string; code: string; name: string; examDate: string };

/* ── Dates ────────────────────────────────────────────────────────────── */

export const addDays = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const diffDays = (a: string, b: string): number =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);

export const lundiDe = (iso: string): string => {
  const w = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, -((w + 6) % 7));
};

/* ── Heures ───────────────────────────────────────────────────────────── */

/** « 08:30 » → 510. Une heure illisible rend `null`, jamais NaN. */
export function minutesDe(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export const hhmm = (minutes: number): string => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** L'heure de fin d'un bloc, ou « » si son heure de début est illisible. */
export function finDuBloc(slot: string): string {
  const debut = minutesDe(slot);
  return debut === null ? "" : hhmm(debut + DUREE_BLOC_MIN);
}

/**
 * Le temps libre entre deux blocs qui se suivent.
 *
 * `null` quand on ne sait pas le dire (heure illisible) ou quand les blocs se
 * chevauchent : on n'écrit pas « Pause −20 min ».
 */
export function pauseEntre(slotA: string, slotB: string): { minutes: number; repas: boolean } | null {
  const a = minutesDe(slotA);
  const b = minutesDe(slotB);
  if (a === null || b === null) return null;
  const minutes = b - (a + DUREE_BLOC_MIN);
  if (minutes <= 0) return null;
  return { minutes, repas: minutes >= SEUIL_REPAS_MIN };
}

/**
 * Le bloc sur lequel agir MAINTENANT : celui qui est en cours, sinon le
 * prochain de la journée, sinon rien. Un bloc déjà coché est passé.
 */
export function blocMaintenant<B extends { id: string; slot: string }>(
  blocs: readonly B[],
  maintenantMin: number,
  done: ReadonlySet<string>,
): { bloc: B; etat: "en-cours" | "suivant" } | null {
  for (const bloc of blocs) {
    if (done.has(bloc.id)) continue;
    const debut = minutesDe(bloc.slot);
    if (debut === null) continue;
    if (maintenantMin >= debut && maintenantMin < debut + DUREE_BLOC_MIN) return { bloc, etat: "en-cours" };
    if (maintenantMin < debut) return { bloc, etat: "suivant" };
  }
  return null;
}

/* ── Les compte à rebours ─────────────────────────────────────────────── */

/**
 * Une tuile par matière dont la Klausur n'est pas passée, la plus proche
 * d'abord. `memeJour` compte les Klausuren tombant le même jour : deux examens
 * le même jour se préparent autrement, l'écran doit le dire.
 */
export function compteARebours(faecher: readonly VueFach[], aujourdhui: string) {
  const parDate = new Map<string, number>();
  for (const f of faecher) parDate.set(f.examDate, (parDate.get(f.examDate) ?? 0) + 1);
  return faecher
    .filter((f) => f.examDate >= aujourdhui)
    .sort((a, b) => (a.examDate === b.examDate ? a.code.localeCompare(b.code) : a.examDate < b.examDate ? -1 : 1))
    .map((f) => ({ ...f, jours: diffDays(aujourdhui, f.examDate), memeJour: parDate.get(f.examDate) ?? 1 }));
}

/* ── La charge qui reste ──────────────────────────────────────────────── */

/** Les blocs encore à faire : à partir d'aujourd'hui, et pas cochés. */
const restants = (jours: readonly VueJour[], aujourdhui: string, done: ReadonlySet<string>): VueBloc[] =>
  jours.filter((j) => j.date >= aujourdhui).flatMap((j) => j.blocs.filter((b) => !done.has(b.id)));

/**
 * Ce qui reste par matière, la plus chargée d'abord. Une matière sans bloc
 * restant reste dans la liste, à zéro : sinon on croirait qu'elle a disparu.
 */
export function chargeParMatiere(jours: readonly VueJour[], faecher: readonly VueFach[], aujourdhui: string, done: ReadonlySet<string>) {
  const compte = new Map<string, number>();
  for (const b of restants(jours, aujourdhui, done)) {
    if (!b.fachId) continue;
    compte.set(b.fachId, (compte.get(b.fachId) ?? 0) + 1);
  }
  const lignes = faecher
    .map((f) => {
      const blocs = compte.get(f.id) ?? 0;
      return { ...f, blocs, minutes: blocs * DUREE_BLOC_MIN };
    })
    .sort((a, b) => b.blocs - a.blocs || (a.examDate < b.examDate ? -1 : 1));
  const total = lignes.reduce((n, l) => n + l.blocs, 0);
  return { lignes, total: { blocs: total, minutes: total * DUREE_BLOC_MIN } };
}

/**
 * Ce qui reste, semaine par semaine, jusqu'à la dernière Klausur.
 *
 * Les Klausuren viennent des MATIÈRES, pas des jours du calendrier : le
 * calendrier n'en garde qu'une par date, et deux examens le même jour doivent
 * apparaître tous les deux.
 */
export function chargeParSemaine(jours: readonly VueJour[], faecher: readonly VueFach[], aujourdhui: string, done: ReadonlySet<string>) {
  const semaines = new Map<
    string,
    { lundi: string; minutes: number; parFach: Map<string, { fachId: string; code: string; minutes: number }>; exams: VueFach[] }
  >();
  const semaine = (lundi: string) => {
    let s = semaines.get(lundi);
    if (!s) {
      s = { lundi, minutes: 0, parFach: new Map(), exams: [] };
      semaines.set(lundi, s);
    }
    return s;
  };

  for (const b of restants(jours, aujourdhui, done)) {
    const s = semaine(lundiDe(b.date));
    s.minutes += DUREE_BLOC_MIN;
    const cle = b.fachId || "#bilan";
    const p = s.parFach.get(cle) ?? { fachId: b.fachId, code: b.code, minutes: 0 };
    p.minutes += DUREE_BLOC_MIN;
    s.parFach.set(cle, p);
  }
  for (const f of faecher) {
    if (f.examDate < aujourdhui) continue;
    semaine(lundiDe(f.examDate)).exams.push(f);
  }

  return [...semaines.values()]
    .sort((a, b) => (a.lundi < b.lundi ? -1 : 1))
    .map((s) => ({
      lundi: s.lundi,
      minutes: s.minutes,
      parFach: [...s.parFach.values()].sort((a, b) => b.minutes - a.minutes),
      exams: [...s.exams].sort((a, b) => (a.examDate < b.examDate ? -1 : 1)),
    }));
}

/* ── Le fichier du calendrier ─────────────────────────────────────────── */

/** Échappe un texte iCalendar (RFC 5545 § 3.3.11). */
const echappe = (s: string): string => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Plie une ligne à 75 octets (RFC 5545 § 3.1), sans couper un caractère UTF-8. */
function plie(ligne: string): string {
  const enc = new TextEncoder();
  if (enc.encode(ligne).length <= 75) return ligne;
  const morceaux: string[] = [];
  let courant = "";
  let taille = 0;
  for (const ch of ligne) {
    const n = enc.encode(ch).length;
    const max = morceaux.length === 0 ? 75 : 74;
    if (taille + n > max) {
      morceaux.push(courant);
      courant = "";
      taille = 0;
    }
    courant += ch;
    taille += n;
  }
  morceaux.push(courant);
  return morceaux.join("\r\n ");
}

const compacte = (iso: string): string => iso.replace(/-/g, "");

export type OptionsIcs = {
  faecher: readonly VueFach[];
  jours: readonly VueJour[];
  aujourdhui: string;
  /** Nombre de jours de blocs exportés à partir d'aujourd'hui. */
  periode: number;
  avecBlocs: boolean;
  rappels: boolean;
  /** Le titre d'un bloc, déjà traduit : `(bloc) => "TM2 · Kapitel 8 — Exercices"`. */
  titreBloc: (b: VueBloc) => string;
  /** « Klausur TM2 — Technische Mechanik 2 ». */
  titreKlausur: (f: VueFach) => string;
  /** Horodatage DTSTAMP, en UTC « AAAAMMJJTHHMMSSZ ». Paramètre pour les tests. */
  stamp: string;
};

/**
 * Le fichier .ics du programme.
 *
 * Les Klausuren sont en JOURNÉE ENTIÈRE : TRED ne connaît pas leur heure, et
 * un examen placé à minuit serait une fausse information. Les blocs sont en
 * heure LOCALE flottante (sans fuseau) : 08:30 reste 08:30 sur le téléphone,
 * où qu'il soit réglé.
 *
 * Toutes les Klausuren à venir sont exportées ; la période ne borne que les
 * blocs, qui changent dès que l'étudiant avance.
 */
export function programmeIcs(o: OptionsIcs): string {
  const l: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TRED//Klausurplan//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:TRED Klausurplan"];

  for (const f of [...o.faecher].filter((x) => x.examDate >= o.aujourdhui).sort((a, b) => (a.examDate < b.examDate ? -1 : 1))) {
    l.push(
      "BEGIN:VEVENT",
      `UID:klausur-${f.id}@tred-tutor.de`,
      `DTSTAMP:${o.stamp}`,
      `DTSTART;VALUE=DATE:${compacte(f.examDate)}`,
      `DTEND;VALUE=DATE:${compacte(addDays(f.examDate, 1))}`,
      `SUMMARY:${echappe(o.titreKlausur(f))}`,
      "TRANSP:TRANSPARENT",
    );
    if (o.rappels) {
      // Une semaine avant, puis la veille à 18:00 (minuit du jour J moins 6 h).
      l.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${echappe(o.titreKlausur(f))}`, "TRIGGER:-P7D", "END:VALARM");
      l.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${echappe(o.titreKlausur(f))}`, "TRIGGER:-PT6H", "END:VALARM");
    }
    l.push("END:VEVENT");
  }

  if (o.avecBlocs) {
    const fin = addDays(o.aujourdhui, Math.max(1, o.periode));
    for (const j of o.jours) {
      if (j.date < o.aujourdhui || j.date >= fin) continue;
      for (const b of j.blocs) {
        const debut = minutesDe(b.slot);
        if (debut === null) continue;
        const d = compacte(j.date);
        l.push(
          "BEGIN:VEVENT",
          `UID:bloc-${b.id.replace(/[^A-Za-z0-9-]/g, "_")}-${d}@tred-tutor.de`,
          `DTSTAMP:${o.stamp}`,
          `DTSTART:${d}T${hhmm(debut).replace(":", "")}00`,
          `DTEND:${d}T${hhmm(debut + DUREE_BLOC_MIN).replace(":", "")}00`,
          `SUMMARY:${echappe(o.titreBloc(b))}`,
          "END:VEVENT",
        );
      }
    }
  }

  l.push("END:VCALENDAR");
  return `${l.map(plie).join("\r\n")}\r\n`;
}

/**
 * Le premier jour d'un programme cree maintenant : aujourd'hui tant que le
 * premier bloc n'est pas termine, sinon demain. Un examen demain (ou avant)
 * garde aujourd'hui : c'est le seul jour qui reste.
 */
export function premierJour(aujourdhui: string, maintenantMin: number, examens: readonly string[] = [], premierBloc = "08:30"): string {
  const demain = addDays(aujourdhui, 1);
  const fini = maintenantMin >= (minutesDe(premierBloc) ?? 0) + DUREE_BLOC_MIN;
  return fini && examens.every((d) => d > demain) ? demain : aujourdhui;
}
