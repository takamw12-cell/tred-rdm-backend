import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { ORPCError } from "@orpc/server";
import { authed } from "../middleware/auth";
import { db } from "../database";
import { studyProgram, studyProgramDone, studyProgramFach } from "../database/schema";
import { buildKlausurPlan, ETAPES_DU_BLOC, type PlanFach, type PlanReglages } from "../lib/klausur-plan";
import { isMissingTable } from "../lib/db-missing-table";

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
        code: z.string().trim().min(1).max(12),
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
