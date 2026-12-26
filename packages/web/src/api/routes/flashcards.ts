import { z } from "zod";
import { and, asc, count, desc, eq, inArray, lte, min, notInArray } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { authed } from "../middleware/auth";
import { db } from "../database";
import { document, flashcard, misconception, subject } from "../database/schema";
import { MAX_CARDS_PER_USER, endOfBerlinDay, newCardSchedule, previewDays, reviewCardGraded, type ReviewGrade } from "../lib/flashcards";
import { buildDecks, deckResolver } from "../lib/flashcard-decks";
import { masteryBySubject, weakestConcepts, type MasteryDb } from "../lib/concept-mastery";
import { pickDailyCards } from "../lib/daily-review";

/**
 * Karteikarten (V2 — Pilier 1). La génération par l'IA est une route Hono
 * (POST /api/flashcards/generate, voir api/flashcards/routes.ts) ; ici, tout
 * ce qui est rapide :
 *
 *   summary  le bloc « Heute zu wiederholen » du tableau de bord + la lacune
 *            ouverte la plus tenace qui n'a pas encore de cartes
 *   decks    les paquets par matière (lib/flashcard-decks.ts)
 *   due      les cartes dues aujourd'hui (fin de journée à Berlin)
 *   review   les quatre notes de 9/9, ou « Gewusst » / « Nicht gewusst »
 *   list     mes cartes, d'une matière ou de toutes ; create / remove
 *
 * Tant que la table n'existe pas (migration pas lancée), summary répond
 * { available: false } : le tableau de bord masque le bloc au lieu d'échouer.
 */

const cardOut = (r: typeof flashcard.$inferSelect) => ({
  id: r.id,
  front: r.frontContent,
  back: r.backContent,
  topic: r.topic,
  sourceType: r.sourceType,
  sourceLabel: r.sourceLabel,
  nextReviewDate: r.nextReviewDate,
  intervalDays: r.intervalDays,
  reviews: r.reviews,
  lapses: r.lapses,
  /** Le retour de la carte pour chaque note, en jours. */
  preview: previewDays(r, new Date()),
});

/** Les matières du compte, et la matière de chacune de ses cartes (sans le texte des cartes). */
async function cardsBySubject(uid: string) {
  const [subjects, docs, cards] = await Promise.all([
    db.select({ id: subject.id, name: subject.name, color: subject.color }).from(subject).where(eq(subject.userId, uid)).orderBy(asc(subject.position)),
    db.select({ id: document.id, subjectId: document.subjectId }).from(document).where(eq(document.userId, uid)),
    db
      .select({ id: flashcard.id, sourceType: flashcard.sourceType, sourceId: flashcard.sourceId, sourceLabel: flashcard.sourceLabel, next: flashcard.nextReviewDate })
      .from(flashcard)
      .where(eq(flashcard.userId, uid))
      // Les plus en retard d'abord, puis les plus difficiles.
      .orderBy(asc(flashcard.nextReviewDate), desc(flashcard.lapses)),
  ]);
  const deckOf = deckResolver(subjects, new Map(docs.map((d) => [d.id, d.subjectId])));
  const dueBefore = endOfBerlinDay(new Date()).getTime();
  return { subjects, cards: cards.map((c) => ({ id: c.id, deck: deckOf(c), due: c.next.getTime() <= dueBefore })) };
}

/** Le texte de ces cartes, dans l'ordre demandé. */
async function cardsById(uid: string, wanted: { id: string; deck: string }[]) {
  if (wanted.length === 0) return [];
  const rows = await db.select().from(flashcard).where(and(eq(flashcard.userId, uid), inArray(flashcard.id, wanted.map((w) => w.id))));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return wanted.flatMap((w) => {
    const r = byId.get(w.id);
    return r ? [{ ...cardOut(r), deck: w.deck }] : [];
  });
}

const deckKey = z.string().min(1).max(128).optional();

export const flashcards = {
  summary: authed.handler(async ({ context }) => {
    const uid = context.user.id;
    try {
      const dueBefore = endOfBerlinDay(new Date());
      const [[due], [total]] = await Promise.all([
        db
          .select({ n: count() })
          .from(flashcard)
          .where(and(eq(flashcard.userId, uid), lte(flashcard.nextReviewDate, dueBefore))),
        db.select({ n: count(), next: min(flashcard.nextReviewDate) }).from(flashcard).where(eq(flashcard.userId, uid)),
      ]);

      // La lacune à proposer : ouverte, la plus vue, sans cartes déjà créées.
      const covered = (
        await db
          .select({ id: flashcard.sourceId })
          .from(flashcard)
          .where(and(eq(flashcard.userId, uid), eq(flashcard.sourceType, "gap")))
          .groupBy(flashcard.sourceId)
      )
        .map((r) => r.id)
        .filter((id): id is string => Boolean(id));
      const [gap] = await db
        .select({ id: misconception.id, topic: misconception.topic, label: misconception.label })
        .from(misconception)
        .where(
          and(
            eq(misconception.userId, uid),
            eq(misconception.status, "open"),
            covered.length ? notInArray(misconception.id, covered) : undefined,
          ),
        )
        .orderBy(desc(misconception.timesSeen), desc(misconception.lastSeen))
        .limit(1);

      return {
        available: true as const,
        dueToday: due?.n ?? 0,
        total: total?.n ?? 0,
        nextReviewDate: total?.next ?? null,
        gap: gap ?? null,
      };
    } catch (err) {
      console.error("[flashcards] summary — table absente ? (migre-flashcards.mjs)", (err as Error).message);
      return { available: false as const, dueToday: 0, total: 0, nextReviewDate: null, gap: null };
    }
  }),

  // Le bloc « Mein Fortschritt » du tableau de bord, en UNE lecture : la
  // maîtrise par matière (lib/concept-mastery.ts) et les cartes du jour —
  // cinq au plus, d'abord celles des concepts les plus fragiles
  // (lib/daily-review.ts). Tout est lu pour le compte de la session.
  progress: authed.handler(async ({ context }) => {
    const uid = context.user.id;
    const masteryDb = db as unknown as MasteryDb;
    try {
      const [subjects, weak, due] = await Promise.all([
        masteryBySubject(masteryDb, uid),
        weakestConcepts(masteryDb, uid, 10),
        db
          .select()
          .from(flashcard)
          .where(and(eq(flashcard.userId, uid), lte(flashcard.nextReviewDate, endOfBerlinDay(new Date()))))
          .orderBy(asc(flashcard.nextReviewDate), desc(flashcard.lapses))
          .limit(200)
          // Table des cartes pas encore créée : la maîtrise s'affiche quand même.
          .catch(() => [] as (typeof flashcard.$inferSelect)[]),
      ]);
      return {
        available: true as const,
        subjects,
        dueToday: due.length,
        daily: pickDailyCards(due, weak).map((c) => ({ id: c.id, front: c.frontContent, topic: c.topic })),
      };
    } catch (err) {
      console.error("[progress]", (err as Error).message);
      return { available: false as const, subjects: [], dueToday: 0, daily: [] };
    }
  }),

  /** Les paquets par matière : combien de cartes, combien à réviser aujourd'hui. */
  decks: authed.handler(async ({ context }) => {
    const { subjects, cards } = await cardsBySubject(context.user.id);
    return buildDecks(subjects, cards);
  }),

  due: authed
    .input(z.object({ limit: z.number().int().min(1).max(200).optional(), deck: deckKey }).optional())
    .handler(async ({ input, context }) => {
      const { cards } = await cardsBySubject(context.user.id);
      return cardsById(context.user.id, cards.filter((c) => c.due && (!input?.deck || c.deck === input.deck)).slice(0, input?.limit ?? 100));
    }),

  // `knew` : les clients à deux boutons. `grade` : les quatre notes de 9/9.
  review: authed
    .input(z.object({ id: z.string().max(128).min(1), knew: z.boolean().optional(), grade: z.number().int().min(1).max(4).optional() }).refine((v) => v.knew !== undefined || v.grade !== undefined))
    .handler(async ({ input, context }) => {
      const [card] = await db
        .select()
        .from(flashcard)
        .where(and(eq(flashcard.id, input.id), eq(flashcard.userId, context.user.id)))
        .limit(1);
      if (!card) throw new ORPCError("NOT_FOUND");
      const now = new Date();
      const next = reviewCardGraded(card, (input.grade ?? (input.knew ? 3 : 1)) as ReviewGrade, now);
      await db
        .update(flashcard)
        .set({ ...next, lastReviewedAt: now })
        .where(and(eq(flashcard.id, card.id), eq(flashcard.userId, context.user.id)));
      return { id: card.id, intervalDays: next.intervalDays, nextReviewDate: next.nextReviewDate };
    }),

  // Une matière à la fois quand `deck` est donné : la liste ne s'arrête plus à 500 cartes.
  list: authed
    .input(z.object({ limit: z.number().int().min(1).max(1000).optional(), deck: deckKey }).optional())
    .handler(async ({ input, context }) => {
      const { cards } = await cardsBySubject(context.user.id);
      return cardsById(context.user.id, cards.filter((c) => !input?.deck || c.deck === input.deck).slice(0, input?.limit ?? 500));
    }),

  create: authed
    .input(
      z.object({
        front: z.string().trim().min(2).max(300),
        back: z.string().trim().min(1).max(700),
        topic: z.string().trim().max(60).optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(flashcard).where(eq(flashcard.userId, context.user.id));
      if (n >= MAX_CARDS_PER_USER) throw new ORPCError("CONFLICT", { message: "too_many_cards" });
      const now = new Date();
      const id = `fc_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
      await db.insert(flashcard).values({
        id,
        userId: context.user.id,
        frontContent: input.front,
        backContent: input.back,
        topic: input.topic ?? "",
        sourceType: "manual",
        ...newCardSchedule(now),
        createdAt: now,
      });
      return { id };
    }),

  remove: authed.input(z.object({ id: z.string().max(128).min(1) })).handler(async ({ input, context }) => {
    await db.delete(flashcard).where(and(eq(flashcard.id, input.id), eq(flashcard.userId, context.user.id)));
    return { ok: true };
  }),
};
