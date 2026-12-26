import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { ORPCError } from "@orpc/server";
import { authed } from "../middleware/auth";
import { db } from "../database";
import { document, studyProgram, studyProgramDone, studyProgramFach, subject } from "../database/schema";
import { buildKlausurPlan, ETAPES_DU_BLOC, type PlanFach, type PlanReglages } from "../lib/klausur-plan";
import { isMissingTable } from "../lib/db-missing-table";
import { MAX_CODE, shortCode, chaptersInside, cleanFileTitle, suggestChapters, UNSORTED, type SuggestDoc } from "../lib/programme-suggest";

/**
 * « Mein Klausurplan » (2026-12-22) — voir lib/klausur-plan.ts.
 *
 * L'etudiant ecrit lui-meme ses matieres, ses dates d'examen et ses
 * chapitres. Le calendrier est CALCULE a chaque lecture : aucun modele de
 * langage n'est appele, donc aucun cout, et deux lectures du meme etat
 * donnent exactement le meme programme.
 *
 * Ce qui est enregistre, c'est seulement ce qu'un recalcul ne retrouverait
 * pas : la saisie de l'etudiant, et les blocs qu'il a coches.
 */

/** Vingt matieres : au-dela, ce n'est plus un semestre, c'est une liste. */
const MAX_FAECHER = 20;
/** Soixante chapitres par matiere : un polycopie en a rarement plus de trente. */
const MAX_CHAPITRES = 60;
/** Dix blocs pour un chapitre : plus de 22 heures sur un seul sujet. */
const MAX_BLOCS = 10;

const jour = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date_format");

const chapitresSchema = z
  .array(z.object({ title: z.string().trim().min(1).max(160), blocks: z.number().int().min(1).max(MAX_BLOCS) }))
  .max(MAX_CHAPITRES);

/** Le JSON de la base est de la donnee, pas du code : une ligne illisible vaut une liste vide. */
function lireChapitres(raw: string): { title: string; blocks: number }[] {
  try {
    const parsed = chapitresSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function lireListe(raw: string, max: number): string[] {
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max) : [];
  } catch {
    return [];
  }
}

/**
 * Le programme du compte, ou `null`.
 *
 * Tant que `migre-programme-klausuren.mjs` n'a pas tourne, les trois tables
 * n'existent pas. Une lecture doit alors repondre « pas encore de programme »
 * et non 500 : le reste de TRED n'a rien a voir avec cette fonction, et une
 * page qui tombe se lit comme une panne generale. Meme traitement que
 * concept-mastery.ts le 19 nov. 2026.
 */
async function programmeDe(uid: string) {
  try {
    const rows = await db.select().from(studyProgram).where(eq(studyProgram.userId, uid)).limit(1);
    return rows[0] ?? null;
  } catch (err) {
    if (isMissingTable(err)) return null;
    throw err;
  }
}

/** Une ecriture avant la migration : on le DIT, au lieu d'un 500 muet. */
function refuserSiPasMigre(err: unknown): never {
  if (isMissingTable(err)) throw new ORPCError("BAD_REQUEST", { message: "not_migrated" });
  throw err;
}

export const programme = {
  /**
   * Le programme complet : les reglages, les matieres, le calendrier calcule,
   * et les blocs deja coches. `programme: null` tant que rien n'est saisi —
   * l'ecran propose alors d'ajouter une premiere matiere.
   */
  mine: authed.handler(async ({ context }) => {
    const uid = context.user.id;
    const prog = await programmeDe(uid);
    if (!prog) return { programme: null, faecher: [], jours: [], parFach: {}, done: [], etapes: ETAPES_DU_BLOC };

    const [faecher, coches] = await Promise.all([
      db.select().from(studyProgramFach).where(eq(studyProgramFach.programId, prog.id)).orderBy(asc(studyProgramFach.position)),
      db.select({ blockId: studyProgramDone.blockId }).from(studyProgramDone).where(eq(studyProgramDone.programId, prog.id)),
    ]);

    const reglages: PlanReglages = {
      start: prog.startDate,
      blocksPerDay: prog.blocksPerDay,
      daysPerWeek: prog.daysPerWeek,
      slots: lireListe(prog.slots, 8),
      rest: lireListe(prog.rest, 200),
    };
    const entrees: PlanFach[] = faecher.map((f) => ({
      id: f.id,
      code: f.code,
      name: f.name,
      examDate: f.examDate,
      chapters: lireChapitres(f.chapters),
    }));

    const { jours, parFach } = buildKlausurPlan(entrees, reglages);
    return {
      programme: { startDate: prog.startDate, blocksPerDay: prog.blocksPerDay, daysPerWeek: prog.daysPerWeek, slots: reglages.slots, rest: reglages.rest },
      faecher: faecher.map((f) => ({ id: f.id, subjectId: f.subjectId, code: f.code, name: f.name, examDate: f.examDate, chapters: lireChapitres(f.chapters) })),
      jours,
      parFach,
      done: coches.map((c) => c.blockId),
      etapes: ETAPES_DU_BLOC,
    };
  }),

  /** Cree le programme ou change ses reglages. Un seul par compte. */
  setup: authed
    .input(
      z.object({
        startDate: jour,
        blocksPerDay: z.number().int().min(1).max(6).default(3),
        daysPerWeek: z.number().int().min(1).max(7).default(6),
        slots: z.array(z.string().trim().max(10)).max(8).default(["08:30", "11:15", "15:00"]),
        rest: z.array(jour).max(200).default([]),
      }),
    )
    .handler(async ({ context, input }) => {
      const uid = context.user.id;
      const existant = await programmeDe(uid);
      const valeurs = {
        startDate: input.startDate,
        blocksPerDay: input.blocksPerDay,
        daysPerWeek: input.daysPerWeek,
        slots: JSON.stringify(input.slots),
        rest: JSON.stringify(input.rest),
        updatedAt: new Date(),
      };
      if (existant) {
        await db.update(studyProgram).set(valeurs).where(and(eq(studyProgram.id, existant.id), eq(studyProgram.userId, uid)));
        return { id: existant.id };
      }
      const id = crypto.randomUUID();
      await db.insert(studyProgram).values({ id, userId: uid, ...valeurs }).catch(refuserSiPasMigre);
      return { id };
    }),

  /**
   * Le programme PROPOSE a partir des cours deposes : une matiere par Fach, ses
   * chapitres lus dans les fichiers (lib/programme-suggest.ts, sans modele de
   * langage). Rien n'est enregistre ici : l'etudiant donne ses dates, decoche,
   * puis `adopt` ecrit.
   */
  suggest: authed.handler(async ({ context }) => {
    const uid = context.user.id;
    const [faecher, docs, prog] = await Promise.all([
      db.select({ id: subject.id, name: subject.name }).from(subject).where(eq(subject.userId, uid)).orderBy(asc(subject.position)),
      db
        // Le debut du texte suffit : neuf matieres font deja des dizaines de Mo de texte.
        .select({ id: document.id, subjectId: document.subjectId, title: document.title, kind: document.kind, pageCount: document.pageCount, head: sql<string>`substr(${document.textContent}, 1, 3000)` })
        .from(document)
        .where(and(eq(document.userId, uid), inArray(document.kind, ["vorlesung", "other"]))),
      programmeDe(uid),
    ]);
    const deja = prog
      ? new Set((await db.select({ subjectId: studyProgramFach.subjectId }).from(studyProgramFach).where(eq(studyProgramFach.programId, prog.id))).map((f) => f.subjectId))
      : new Set<string | null>();

    // « other » : le nom du fichier ne disait rien (« V05.pdf »). Ces documents
    // ne comptent que si la matiere n'a aucun cours reconnu.
    const reconnus = new Set(docs.filter((d) => d.kind === "vorlesung").map((d) => d.subjectId));
    const cours = docs.filter((d) => d.kind === "vorlesung" || !reconnus.has(d.subjectId));
    const parFach = new Map<string, SuggestDoc[]>();
    for (const d of cours) parFach.set(d.subjectId ?? UNSORTED, [...(parFach.get(d.subjectId ?? UNSORTED) ?? []), { id: d.id, title: d.title, pageCount: d.pageCount ?? 0, head: d.head ?? "" }]);

    const libres = faecher.filter((f) => !deja.has(f.id)).slice(0, MAX_FAECHER);
    // Un nouvel etudiant n'a encore rien range : ses cours forment une matiere
    // qu'il nomme lui-meme. Sans cela, sa page « programme » restait vide.
    const nonRanges = parFach.get(UNSORTED) ?? [];
    if (nonRanges.length && !deja.has(null) && libres.length < MAX_FAECHER) libres.push({ id: UNSORTED, name: nonRanges.length === 1 ? cleanFileTitle(nonRanges[0]!.title) : "" });
    return Promise.all(
      libres.map(async (f) => {
        const siens = parFach.get(f.id) ?? [];
        let chapters = suggestChapters(siens, f.name);
        // Un seul polycopie : on lit ses chapitres dedans, si son sommaire est net.
        const seul = siens.length === 1 ? siens[0]! : null;
        if (seul) {
          const [entier] = await db
            .select({ id: document.id, title: document.title, kind: document.kind, textContent: document.textContent })
            .from(document)
            .where(and(eq(document.id, seul.id), eq(document.userId, uid)));
          const dedans = entier ? chaptersInside({ ...entier, pageCount: seul.pageCount }) : null;
          if (dedans) chapters = dedans;
        }
        const at = f.name.indexOf(" – ");
        return {
          subjectId: f.id,
          code: shortCode(at > 0 ? f.name.slice(0, at) : f.name),
          name: (at > 0 ? f.name.slice(at + 3) : f.name).slice(0, 120),
          chapters: chapters.slice(0, MAX_CHAPITRES),
        };
      }),
    );
  }),

  /** Enregistre la proposition validee, en une fois : le programme et ses matieres, ou rien. */
  adopt: authed
    .input(
      z.object({
        startDate: jour,
        blocksPerDay: z.number().int().min(1).max(3).default(3),
        faecher: z
          .array(z.object({ subjectId: z.string().min(1).max(64), code: z.string().trim().min(1).max(120), name: z.string().trim().min(1).max(120), examDate: jour, chapters: chapitresSchema }))
          .min(1)
          .max(MAX_FAECHER),
      }),
    )
    .handler(async ({ context, input }) => {
      const uid = context.user.id;
      const demandes = new Set(input.faecher.map((f) => f.subjectId));
      const ids = [...demandes].filter((id) => id !== UNSORTED);
      // `authed` dit QUI appelle, pas ce qu'il possede.
      const siens = ids.length ? await db.select({ id: subject.id }).from(subject).where(and(eq(subject.userId, uid), inArray(subject.id, ids))) : [];
      if (siens.length !== ids.length || demandes.size !== input.faecher.length) throw new ORPCError("BAD_REQUEST", { message: "unknown_subject" });

      const existant = await programmeDe(uid);
      const deja = existant ? await db.select({ subjectId: studyProgramFach.subjectId }).from(studyProgramFach).where(eq(studyProgramFach.programId, existant.id)) : [];
      const connus = new Set(deja.map((f) => f.subjectId ?? UNSORTED));
      const nouveaux = input.faecher.filter((f) => !connus.has(f.subjectId));
      if (deja.length + nouveaux.length > MAX_FAECHER) throw new ORPCError("BAD_REQUEST", { message: "too_many_faecher" });

      const programId = existant?.id ?? crypto.randomUUID();
      await db
        .transaction(async (tx) => {
          // Un programme existant garde ses reglages : on ne fait qu'ajouter des matieres.
          if (!existant)
            await tx.insert(studyProgram).values({
              id: programId,
              userId: uid,
              startDate: input.startDate,
              blocksPerDay: input.blocksPerDay,
              daysPerWeek: 6,
              slots: JSON.stringify(["08:30", "11:15", "15:00"].slice(0, input.blocksPerDay)),
              rest: "[]",
              updatedAt: new Date(),
            });
          if (nouveaux.length)
            await tx.insert(studyProgramFach).values(
              nouveaux.map((f, i) => ({ id: crypto.randomUUID(), programId, userId: uid, subjectId: f.subjectId === UNSORTED ? null : f.subjectId, code: shortCode(f.code), name: f.name, examDate: f.examDate, chapters: JSON.stringify(f.chapters), position: deja.length + i })),
            );
        })
        .catch(refuserSiPasMigre);
      return { id: programId, added: nouveaux.length };
    }),

  /**
   * Ajoute une matiere, ou remplace celle dont l'`id` est donne.
   *
   * Le recoupement sur `userId` est dans le `where` de l'UPDATE, pas dans un
   * `if` apres lecture : `authed` dit QUI appelle, pas ce qu'il possede.
   */
  saveFach: authed
    .input(
      z.object({
        id: z.string().max(64).optional(),
        subjectId: z.string().max(64).nullable().default(null),
        code: z.string().trim().min(1).max(MAX_CODE),
        name: z.string().trim().min(1).max(120),
        examDate: jour,
        chapters: chapitresSchema.default([]),
      }),
    )
    .handler(async ({ context, input }) => {
      const uid = context.user.id;
      const prog = await programmeDe(uid);
      if (!prog) throw new ORPCError("BAD_REQUEST", { message: "no_program" });

      const chapitres = JSON.stringify(input.chapters);
      if (input.id) {
        await db
          .update(studyProgramFach)
          .set({ subjectId: input.subjectId, code: input.code, name: input.name, examDate: input.examDate, chapters: chapitres })
          .where(and(eq(studyProgramFach.id, input.id), eq(studyProgramFach.userId, uid)));
        return { id: input.id };
      }

      const deja = await db.select({ id: studyProgramFach.id }).from(studyProgramFach).where(eq(studyProgramFach.programId, prog.id));
      if (deja.length >= MAX_FAECHER) throw new ORPCError("BAD_REQUEST", { message: "too_many_faecher" });

      const id = crypto.randomUUID();
      await db.insert(studyProgramFach).values({
        id,
        programId: prog.id,
        userId: uid,
        subjectId: input.subjectId,
        code: input.code,
        name: input.name,
        examDate: input.examDate,
        chapters: chapitres,
        position: deja.length,
      });
      return { id };
    }),

  /**
   * Retire une matiere. Ses coches restent en base : elles ne genent personne,
   * et elles reviennent intactes si la matiere est resaisie a l'identique —
   * `blockId` nomme le travail, pas le jour.
   */
  removeFach: authed.input(z.object({ id: z.string().min(1).max(64) })).handler(async ({ context, input }) => {
    await db.delete(studyProgramFach).where(and(eq(studyProgramFach.id, input.id), eq(studyProgramFach.userId, context.user.id)));
    return { ok: true as const };
  }),

  /**
   * Supprime tout le programme : reglages, matieres et coches, ou rien. Les
   * cours, les cartes et les videos vivent ailleurs et ne bougent pas.
   */
  remove: authed.handler(async ({ context }) => {
    const uid = context.user.id;
    await db.transaction(async (tx) => {
      await tx.delete(studyProgramDone).where(eq(studyProgramDone.userId, uid));
      await tx.delete(studyProgramFach).where(eq(studyProgramFach.userId, uid));
      await tx.delete(studyProgram).where(eq(studyProgram.userId, uid));
    });
    return { ok: true as const };
  }),

  /** Coche ou decoche un bloc. */
  toggle: authed.input(z.object({ blockId: z.string().min(1).max(120), done: z.boolean() })).handler(async ({ context, input }) => {
    const uid = context.user.id;
    const prog = await programmeDe(uid);
    if (!prog) throw new ORPCError("BAD_REQUEST", { message: "no_program" });

    if (input.done) {
      await db
        .insert(studyProgramDone)
        .values({ programId: prog.id, blockId: input.blockId, userId: uid, doneAt: new Date() })
        .onConflictDoNothing();
    } else {
      await db.delete(studyProgramDone).where(and(eq(studyProgramDone.programId, prog.id), eq(studyProgramDone.blockId, input.blockId), eq(studyProgramDone.userId, uid)));
    }
    return { ok: true as const };
  }),
};
