/**
 * Le programme guidé jusqu'aux Klausuren (2026-12-22).
 *
 * Reprend le plan que le fondateur a écrit à la main pour ses neuf Klausuren
 * (artefact « Plan Klausuren 2027 ») et le rend calculable pour n'importe quel
 * étudiant : ses matières, ses dates d'examen, ses chapitres.
 *
 * Ce que ce module garde de ce plan-là :
 *
 *   — la journée est faite de BLOCS, pas d'heures floues. Trois blocs de 2 h 15,
 *     du lundi au samedi : quarante heures, et une case à cocher par bloc ;
 *   — un chapitre pèse plusieurs blocs. Le premier est le cours, le dernier est
 *     « tu refais seul », ceux du milieu sont des exercices ;
 *   — quand les chapitres d'une matière sont épuisés, les blocs restants sont
 *     des ALTKLAUSUREN en temps limité ;
 *   — les derniers jours avant un examen lui appartiennent entièrement ;
 *   — le samedi finit par un bilan ;
 *   — rien n'est inventé par un modèle de langage : tout est calculé.
 *
 * Ce module est pur : ni base, ni horloge, ni réseau. On lui donne un état, il
 * rend un programme — donc il se teste sans attendre février.
 */

/** Les quatre étapes d'un bloc. Elles sont la méthode, pas une décoration. */
export const ETAPES_DU_BLOC = [
  { titre: "Lis le cours 20 minutes", detail: "Dans ton Skript, seulement le chapitre du bloc. Pas plus longtemps." },
  { titre: "Donne un exercice à TRED", detail: "Demande l'explication étape par étape, en mode Hörsaal." },
  { titre: "Ferme TRED et refais-le seul", detail: "Sur papier, sans regarder. C'est ici que tu apprends." },
  { titre: "Demande un exercice similaire", detail: "Recommence jusqu'à réussir sans aide, puis coche le bloc." },
] as const;

/** Une matière à préparer. `chapters` vient du polycopié (lib/plan-from-subject.ts). */
export interface PlanFach {
  /** L'identifiant du Fach chez l'étudiant. */
  id: string;
  /** Le sigle affiché sur la pastille : « TM3 », « ELT ». */
  code: string;
  name: string;
  /** La date de la Klausur, « AAAA-MM-JJ ». */
  examDate: string;
  chapters: { title: string; blocks: number }[];
}

export interface PlanReglages {
  /** Premier jour du programme, « AAAA-MM-JJ ». */
  start: string;
  /** Blocs par jour travaillé. Trois : au-delà, le plan n'est plus tenu. */
  blocksPerDay: number;
  /** Jours travaillés par semaine, à partir du lundi. Six = lundi au samedi. */
  daysPerWeek: number;
  /** L'heure annoncée de chaque bloc. Une proposition, pas une contrainte. */
  slots: string[];
  /** Jours chômés (fêtes, déplacements), « AAAA-MM-JJ ». */
  rest?: readonly string[];
}

export type BlocKind = "cours" | "exercices" | "seul" | "altklausur" | "bilan";

export interface PlanBloc {
  /**
   * L'identifiant nomme LE TRAVAIL, pas le jour : `<fachId>#<n>`.
   *
   * L'étudiant ecrit ses matières et ses chapitres a la main, donc il les
   * corrigera. Un identifiant qui contiendrait la date (« 2027-01-04_1_TM3 »)
   * perdrait toutes ses coches des qu'un chapitre est ajoute, parce que tout
   * le calendrier se decale. Ici, « j'ai fait la 7e unite de TM3 » reste vrai
   * quel que soit le jour ou elle retombe.
   */
  id: string;
  date: string;
  slot: string;
  fachId: string;
  code: string;
  kind: BlocKind;
  title: string;
  /** « 2/4 » quand un chapitre tient en plusieurs blocs, sinon vide. */
  part: string;
  hint: string;
}

export interface PlanJour {
  date: string;
  /** La Klausur passée ce jour-là, s'il y en a une. */
  exam: { fachId: string; code: string; name: string } | null;
  blocs: PlanBloc[];
  /** Jour chômé, ou lendemain libéré par un examen. */
  repos: boolean;
}

export interface ProgrammeKlausuren {
  jours: PlanJour[];
  /** Blocs prévus par matière, pour la barre de progression. */
  parFach: Record<string, number>;
}

/** Trois Altklausuren par matière : moins, on ne sait pas où on en est. */
export const ALTKLAUSUREN = 3;
/** Les derniers jours avant une Klausur lui appartiennent en entier. */
export const JOURS_DE_BOURRAGE = 2;

/* ── Dates ────────────────────────────────────────────────────────────── */

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const diffDays = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);

/** Lundi = 1 … dimanche = 7, pour comparer à `daysPerWeek`. */
const weekday = (iso: string): number => ((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/* ── Les unités d'une matière ─────────────────────────────────────────── */

interface Unite {
  kind: BlocKind;
  title: string;
  part: string;
  hint: string;
}

/**
 * Un chapitre de `n` blocs devient `n` unités : le cours, puis des exercices,
 * puis « tu refais seul ». Un chapitre d'un seul bloc est un cours — on ne
 * demande pas de refaire seul ce qu'on vient de lire.
 */
export function unitesDe(fach: PlanFach): Unite[] {
  const out: Unite[] = [];
  for (const ch of fach.chapters) {
    const n = Math.max(1, Math.floor(ch.blocks));
    for (let i = 1; i <= n; i++) {
      const kind: BlocKind = i === 1 ? "cours" : i === n ? "seul" : "exercices";
      out.push({
        kind,
        title: ch.title,
        part: n > 1 ? `${i}/${n}` : "",
        hint: kind === "cours" ? "Cours et exemples guidés" : kind === "seul" ? "Exercices seul, puis correction" : "Exercices",
      });
    }
  }
  for (let i = 1; i <= ALTKLAUSUREN; i++) {
    out.push({ kind: "altklausur", title: "Altklausur", part: `n° ${i}`, hint: "En temps limité, sans aide, puis correction avec TRED" });
  }
  return out;
}

/* ── Le programme ─────────────────────────────────────────────────────── */

interface Etat {
  fach: PlanFach;
  unites: Unite[];
  /** Combien des unités ci-dessus viennent des chapitres (le reste : Altklausuren). */
  chapitres: number;
  /** Les titres de chapitre, pour les reprises une fois tout vu. */
  titres: string[];
  /** Prochaine unité à servir. */
  i: number;
}

/**
 * Tout vu — chapitres et Altklausuren — et la Klausur est encore loin : la
 * matière REPREND ses chapitres, un par un, en boucle.
 *
 * Deux défauts évités d'un coup. Sans reprise, le programme devient VIDE dès
 * qu'une matière a tout vu, y compris la veille de l'examen (trouvé par le
 * test « les deux jours d'avant appartiennent à TM3 »). Et en continuant à
 * numéroter des Altklausuren, on afficherait « Altklausur n° 47 » à un
 * étudiant qui n'en a que trois — un plan qui ment sur ce qu'il demande.
 */
function repriseSuivante(e: Etat): Unite {
  const titre = e.titres[(e.i - e.unites.length) % Math.max(1, e.titres.length)] ?? "Reprise";
  return { kind: "seul", title: titre, part: "reprise", hint: "Reprends-le sans le cours, puis un exercice chronométré" };
}

/**
 * La PRESSION d'une matière : ce qu'il lui reste à faire, divisé par le nombre
 * de jours travaillés qui restent avant sa Klausur.
 *
 * C'est elle qui fait tourner les matières sans table de rotation écrite à la
 * main : celle qui a le plus de retard passe devant. Une matière à dix
 * chapitres revient donc plus souvent qu'une matière à cinq, et une matière
 * dont l'examen approche prend toute la place d'elle-même.
 */
const pression = (e: Etat, aujourdhui: string, joursRestants: number): number => {
  if (diffDays(aujourdhui, e.fach.examDate) <= 0) return 0;
  // Plus rien de prévu ne veut pas dire plus rien à faire : il reste les
  // Altklausuren. Le plancher à 1 garde la matière dans la rotation, et il
  // grandit tout seul à mesure que la Klausur approche.
  const reste = Math.max(1, e.unites.length - e.i);
  return reste / Math.max(1, joursRestants);
};

export function buildKlausurPlan(faecher: readonly PlanFach[], reglages: PlanReglages): ProgrammeKlausuren {
  const etats: Etat[] = faecher
    .filter((f) => f.chapters.length > 0)
    .map((f) => {
      const unites = unitesDe(f);
      return { fach: f, unites, chapitres: unites.length - ALTKLAUSUREN, titres: f.chapters.map((c) => c.title), i: 0 };
    })
    .sort((a, b) => (a.fach.examDate < b.fach.examDate ? -1 : 1));

  const parFach: Record<string, number> = {};
  for (const e of etats) parFach[e.fach.id] = 0;
  if (etats.length === 0) return { jours: [], parFach };

  const fin = etats.reduce((max, e) => (e.fach.examDate > max ? e.fach.examDate : max), etats[0]!.fach.examDate);
  const repos = new Set(reglages.rest ?? []);
  const examsParJour = new Map(etats.map((e) => [e.fach.examDate, e.fach]));
  const jours: PlanJour[] = [];

  for (let date = reglages.start; diffDays(date, fin) >= 0; date = addDays(date, 1)) {
    const fach = examsParJour.get(date);
    const exam = fach ? { fachId: fach.id, code: fach.code, name: fach.name } : null;

    // Le jour d'une Klausur, on ne planifie rien : la journée est prise.
    const chome = repos.has(date) || weekday(date) > reglages.daysPerWeek || exam !== null;
    if (chome) {
      jours.push({ date, exam, blocs: [], repos: true });
      continue;
    }

    const blocs: PlanBloc[] = [];
    const dernier = weekday(date) === reglages.daysPerWeek;

    for (let n = 0; n < reglages.blocksPerDay; n++) {
      // Le samedi finit par un bilan : un exercice par matière, sans aide.
      if (dernier && n === reglages.blocksPerDay - 1) {
        blocs.push({
          id: `${date}#bilan`,
          date,
          slot: reglages.slots[n] ?? "",
          fachId: "",
          code: "Bilan",
          kind: "bilan",
          title: "Bilan de la semaine",
          part: "",
          hint: "Un exercice par matière, sans aide, chronométré. Note ce qui bloque.",
        });
        continue;
      }

      // Une Klausur dans deux jours ou moins prend la journée entière.
      const urgent = etats.find((e) => {
        const d = diffDays(date, e.fach.examDate);
        return d > 0 && d <= JOURS_DE_BOURRAGE;
      });

      let choisi = urgent;
      if (!choisi) {
        let meilleure = 0;
        for (const e of etats) {
          const joursRestants = joursOuvres(date, e.fach.examDate, reglages, repos);
          const p = pression(e, date, joursRestants);
          if (p > meilleure) {
            meilleure = p;
            choisi = e;
          }
        }
      }
      if (!choisi) break;

      const u = choisi.unites[choisi.i] ?? repriseSuivante(choisi);
      const rang = choisi.i;
      choisi.i += 1;
      parFach[choisi.fach.id] = (parFach[choisi.fach.id] ?? 0) + 1;
      blocs.push({
        id: `${choisi.fach.id}#${rang}`,
        date,
        slot: reglages.slots[n] ?? "",
        fachId: choisi.fach.id,
        code: choisi.fach.code,
        kind: u.kind,
        title: u.title,
        part: u.part,
        hint: u.hint,
      });
    }

    jours.push({ date, exam: null, blocs, repos: blocs.length === 0 });
  }

  return { jours, parFach };
}

/** Les jours travaillés qui restent entre `de` (exclu) et `a` (inclus). */
export function joursOuvres(de: string, a: string, reglages: PlanReglages, repos: ReadonlySet<string>): number {
  let n = 0;
  for (let d = de; diffDays(d, a) > 0; d = addDays(d, 1)) {
    const suivant = addDays(d, 1);
    if (weekday(suivant) <= reglages.daysPerWeek && !repos.has(suivant)) n += 1;
    if (n > 400) break;
  }
  return n;
}
