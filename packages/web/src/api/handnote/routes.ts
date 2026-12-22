import type { Hono } from "hono";
import { generateText } from "ai";
import { and, eq } from "drizzle-orm";
import { gateway } from "../agent/gateway";
import { auth } from "../auth";
import { db } from "../database";
import { document, flashcard, subject } from "../database/schema";
import { addOutputTokens, tokenCapError, withinTokenCap } from "../lib/plan";
import { PRIMARY_MODEL } from "../lib/ai-models";
import { NOTE_PROFILE, SYSTEM_NOTE, extractJson, noteUserPrompt, profileOfName, type LearningProfile } from "./prompt";

/**
 * POST /api/handnote — la note manuscrite d'une carte (demande du fondateur,
 * 22 déc. 2026 : « les mêmes dessins que Gemini dans 9/9, mais par Claude »).
 *
 *   { cardId, profile? }  →  { note, profile }
 *
 * Claude reçoit les consignes de 9/9 mot pour mot (./prompt.ts) et répond en
 * JSON. Le serveur ne garde rien : il renvoie la réponse brute (bornée en
 * taille), que le navigateur relit avec parseHandNote puis dessine lui-même
 * (web/lib/handnote). La note vit sur l'appareil, comme dans 9/9.
 *
 * Mêmes garde-fous que les cartes : session, clé IA, 20 notes par heure,
 * plafond de tokens de l'abonnement (402).
 */
const calls = new Map<string, number[]>();
const PER_HOUR = 20;
const PROFILES = new Set<LearningProfile>(["calcul", "memoire", "spatial"]);

export function registerHandNoteRoutes(app: Hono) {
  app.post("/api/handnote", async (c) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
    if (!process.env.ANTHROPIC_API_KEY) return c.json({ error: "not_configured" }, 503);
    const uid = session.user.id;

    const body = (await c.req.json().catch(() => null)) as { cardId?: unknown; profile?: unknown } | null;
    const cardId = typeof body?.cardId === "string" ? body.cardId.slice(0, 100) : "";
    if (!cardId) return c.json({ error: "invalid body" }, 400);
    const asked = typeof body?.profile === "string" && PROFILES.has(body.profile as LearningProfile) ? (body.profile as LearningProfile) : null;

    const now = Date.now();
    const recent = (calls.get(uid) ?? []).filter((t) => now - t < 60 * 60 * 1000);
    if (recent.length >= PER_HOUR) return c.json({ error: "rate_limited" }, 429);

    const cap = await withinTokenCap(uid);
    if (!cap.ok) return c.json(tokenCapError(cap.used, cap.cap), 402);

    let card: { front: string; back: string; topic: string; sourceType: string; sourceId: string | null; sourceLabel: string } | undefined;
    let subjectName = "";
    try {
      [card] = await db
        .select({
          front: flashcard.frontContent,
          back: flashcard.backContent,
          topic: flashcard.topic,
          sourceType: flashcard.sourceType,
          sourceId: flashcard.sourceId,
          sourceLabel: flashcard.sourceLabel,
        })
        .from(flashcard)
        .where(and(eq(flashcard.id, cardId), eq(flashcard.userId, uid)))
        .limit(1);
      if (!card) return c.json({ error: "not_found" }, 404);
      // Le Fach du document d'origine, s'il est classé : il choisit le profil et s'écrit en tête de la note.
      if (card.sourceType === "document" && card.sourceId) {
        const [row] = await db
          .select({ name: subject.name })
          .from(document)
          .innerJoin(subject, eq(subject.id, document.subjectId))
          .where(and(eq(document.id, card.sourceId), eq(document.userId, uid)))
          .limit(1);
        subjectName = row?.name ?? "";
      }
    } catch (err) {
      console.error("[handnote] source", (err as Error).message);
      return c.json({ error: "failed" }, 500);
    }

    const profile =
      asked ?? profileOfName(subjectName) ?? profileOfName(`${card.topic} ${card.sourceLabel}`) ?? "calcul";
    calls.set(uid, [...recent, now]);

    try {
      const { text, usage } = await generateText({
        model: gateway(PRIMARY_MODEL),
        system: `${SYSTEM_NOTE}\n${NOTE_PROFILE[profile]}`,
        prompt: noteUserPrompt({ subject: subjectName, topic: card.topic, front: card.front, back: card.back }),
        maxOutputTokens: 4000,
        abortSignal: AbortSignal.timeout(90_000),
      });
      void addOutputTokens(uid, usage?.outputTokens ?? 0);
      const note = extractJson(text);
      if (!note || JSON.stringify(note).length > 40_000) return c.json({ error: "bad_answer" }, 502);
      if (typeof note.title !== "string" || !note.title.trim()) return c.json({ error: "no_concept" }, 422);
      return c.json({ note, profile, subject: subjectName });
    } catch (err) {
      console.error("[handnote] generation failed", (err as Error).message);
      return c.json({ error: "failed" }, 502);
    }
  });
}
