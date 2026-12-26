import { dispatchRender, listRenders, renderFarmConfigured } from "./lib/render-farm";
import type { RouterClient } from "@orpc/server";
import { createAgentUIStream, createUIMessageStreamResponse, generateText, generateObject } from "ai";
import { stream } from "hono/streaming";
import { gateway } from "./agent/gateway";
import { createApp } from "./__core/app";
import { registerAvatarRoutes } from "./avatar/routes";
import { registerMediaRoutes } from "./media/routes";
import { registerTtsRoutes } from "./tts/routes";
import { appIntegrityGate, registerAppIntegrityRoutes } from "./integrity/routes";

/** Plateformes des magasins d'applications (en-tête X-TRED-Platform de l'app mobile). */
const STORE_PLATFORMS = new Set(["ios", "android"]);
import { readProfessor } from "./lib/professor-store";
import { readProfessorCustom } from "./lib/professor-custom";
import { generateMedia, replicateConfigured } from "./lib/replicate-media";
import { ping } from "./routes/ping";
import { documents } from "./routes/documents";
import { savedExercises } from "./routes/saved-exercises";
import { semesters } from "./routes/semesters";
import { chats } from "./routes/chats";
import { langOf } from "./lib/languages";
import { memory } from "./routes/memory";
import { openGaps, noteGap, resolveGap } from "./lib/memory";
import { search } from "./routes/search";
import { subscriptions } from "./routes/subscriptions";
import { notifications } from "./routes/notifications";
import { retention } from "./routes/retention";
import { credits } from "./routes/credits";
import { ads } from "./routes/ads";
import { account } from "./routes/account";
import { reports, listOpenReports, resolveInternalGateReports, resolveReport } from "./routes/reports";
import { feedbackRoutes } from "./routes/feedback";
import { subjects } from "./routes/subjects";
import { courses, myCourseIds } from "./routes/courses";
import { visibleDocuments } from "./lib/visible-documents";
import { adminDenialStatus, checkAdmin } from "./lib/admin-guard";
import { auth } from "./auth";
import { rateLimitMiddleware, userRateBump, userRateLimit, USER_LIMITS } from "./middleware/rate-limit";
import { BATCH_MAX_BYTES, BATCH_MAX_FILES, checkBatch, declaredBatchTooLarge, runBatch } from "./lib/import-batch";
import { docsByTitle, verifyCitation } from "./lib/citations";
import { buildGradePrompt, clampGrades, germanGrade, gradeModelSchema, gradeRequestSchema, tasksToGrade } from "./lib/exam-grade";
import { ownedDocumentFile } from "./lib/document-owner";
import { streamDocument } from "./lib/document-stream";
import { contentMatchesExtension, declaredTooLarge, MAX_UPLOAD_BYTES } from "./lib/upload-guard";
import { saveAttribution, type AttributionDb } from "./lib/attribution";
import { requestSession } from "./lib/request-session";
import { discardImportFile, extractionRefusal } from "./lib/queue/import-job";
import { cleanUtm, UTM_HEADER, utmFromHeader } from "./lib/utm";
import { fetchInstitutionLogo, isAllowedLogoDomain } from "./lib/institution-logo";
import { db } from "./database";
import {
  contentReport,
  document,
  savedExercise,
  semester,
  subject,
  userAccess,
} from "./database/schema";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { buildTutorAgent } from "./agent";
import { domainHint } from "./lib/solvers/domain";
import { routeChat } from "./lib/chat-routing";
import { domainContext } from "./lib/domains";
import { resolveFastPath, withFastPathResult } from "./lib/fast-path";
import { createStreamTimer, lastUserHasAttachment, perfLine } from "./lib/chat-perf";
import { attachedPdfPages, MAX_ATTACHED_PDF_PAGES, pdfPagesExceeded, pruneHistoryFiles } from "./lib/chat-attachments";
import { countPdfPages } from "./lib/pdf-pages";
import { curriculumFor, domainPackText } from "./prompts";
import { studyProfileHint, type StudyProfileInput } from "./lib/study-profile";
import { mailCanReachAnyone } from "./lib/mail";
import { registerAnalyticsRoutes } from "./analytics/routes";
import { registerFlashcardRoutes } from "./flashcards/routes";
import { registerHandNoteRoutes } from "./handnote/routes";
import { registerCourseVideoRoutes } from "./videos/routes";
import { registerVideoRoutes, recordSolverRun } from "./video/routes";
import { registerVisionRoutes } from "./vision/routes";
import { flashcards } from "./routes/flashcards";
import { learning } from "./routes/learning";
import { programme } from "./routes/programme";
import { examPredictor } from "./routes/exam-predictor";
import { briefing } from "./routes/briefing";
import { bumpMastered, type BriefingDb } from "./lib/generate-briefing";
import { sharedKnowledgeRoutes } from "./routes/shared-knowledge";
import { readLearningStyle } from "./lib/learning-style-store";
import { pickStyleReference, STYLE_SAMPLE_CHARS } from "./lib/style-reference";
import { wellFormed } from "./lib/unicode-safe";
import { withSseHeartbeat } from "./lib/sse-heartbeat";
import {
  fileExtension,
  isSupported,
  storageMime,
  UnsupportedFormatError,
} from "./lib/extract";
import { extractInBackground } from "./lib/extract-queue";
import { importQueue, newImportJobId, queueConfigured, queueDepths, queueReady, warmQueues } from "./lib/queue";
import { registerJobRoutes } from "./routes/jobs";
import { renderTikz } from "./lib/tikz";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { s3, S3_BUCKET } from "./lib/s3";
import { storedObjectReader } from "./lib/document-storage";
import { ownedImportScope } from "./lib/import-scope";
import { selectRelevantContext } from "./lib/retrieval";
import { chercherDansDocuments } from "./lib/document-search";
import { searchYoutube, youtubeConfigured } from "./lib/youtube";
import { writeVideoQuery } from "./lib/video-query";
import { freeVoiceLanguages, storyVideoReady } from "./lib/free-voice";
import { drawnVideoReady } from "./lib/video-engine";
import { finalizeQuiz, quizContext, quizModelSchema, quizRequestSchema, quizSystemPrompt } from "./lib/quiz";
import { challengeModelSchema, challengePrompt, challengeRequestSchema, challengeSystemPrompt, excerptFor, groundChallenge, type ChallengeMode, type ChallengeQuestion } from "./lib/doc-challenge";
import { registerArcadeRoutes } from "./arcade/routes";
import { registerExplorerRoutes } from "./explorer/routes";
import { registerSimulateRoutes } from "./simulate/routes";
import { registerEmailRoutes } from "./emails/routes";
import {
  getAccess,
  setActive,
  listUsers,
} from "./lib/access";
import {
  addOutputTokens,
  canAddDocument,
  consume,
  quotaError,
  tokenCapError,
  withinTokenCap,
} from "./lib/plan";
import { notifyExerciseReady } from "./lib/push";
import { startEveningReminder } from "./lib/evening-reminder";
import { startMorningDigest } from "./lib/morning-digest-job";
import { recordMastery, weakestConcepts, type MasteryDb } from "./lib/concept-mastery";
import { socraticFlags } from "./lib/socratic";
import { realWorldRules } from "./lib/real-world";
import { startRetentionHeartbeat } from "./lib/retention/heartbeat";
import { detectDocumentDenial } from "./lib/denial-guard";
import { detectSolverSkip, mustCallToolFirst, samplingTemperature, solverDutyNote } from "./lib/precision";
import { mathDelimiterTransform } from "./lib/math-delimiters";
import { netlistGate } from "./lib/circuit/netlist";
import { captureServerError } from "./lib/sentry";
import { retryWriteRefusal, safeErrorMessage, withDbRetry } from "./lib/db-retry";
import { readJsonObject } from "./lib/json-body";
import { recordStudyDay } from "./lib/streak";
import { streak } from "./routes/streak";
import { referralRoutes } from "./routes/referral";
import { PANIC_EXCERPT_CHARS, groundCheatSheet, panicModelSchema, panicPrompt, panicRequestSchema, panicSystemPrompt } from "./lib/panic";
import { sympyIsReady, sympyReady, verdictForTutor, verifyMath } from "./lib/sympy-verify";
import { HTTPException } from "hono/http-exception";
import { reasoningMaxMs, reasoningWatchdog } from "./lib/reasoning-watchdog";
import { LOCK_FOLLOWUP_NOTE, beyondNetlist, contextNote, contextOf, firstAttachedImage, lockFromHistory, planOf, readSchematic, schematicNote, solved, type NetlistLock } from "./lib/circuit/vision-read";
import { SOLVER_RETRY_NOTE, firstCallForce, retryForce, solverGateEnabled, solverGateStream } from "./lib/solver-gate";
import { applySubscription, endSubscription, grantPass, grantRenewalCredits, markPaymentFailed } from "./lib/billing";
import { isPassKind } from "./lib/passes";
import { grantCredits } from "./lib/credits";
import {
  getCachedTranslation,
  putCachedTranslation,
} from "./lib/translation-cache";
import { getStripe } from "./lib/stripe";
import type Stripe from "stripe";
import { FAST_MODEL, PRIMARY_MODEL } from "./lib/ai-models";
import { realName } from "./lib/display-name";

// API features are oRPC procedures, one file per feature in ./routes/,
// composed into this router — typed end-to-end via the clients
// (web: src/web/lib/api.ts, mobile: lib/api.ts).
export const router = {
  ping,
  documents,
  savedExercises,
  semesters,
  chats,
  memory,
  search,
  subscriptions,
  notifications,
  credits,
  ads,
  account,
  reports,
  feedback: feedbackRoutes,
  subjects,
  courses,
  flashcards,
  learning,
  programme,
  briefing,
  streak,
  referral: referralRoutes,
  examPredictor,
  sharedKnowledge: sharedKnowledgeRoutes,
  retention,
};

export type AppRouter = typeof router;
/** Typed client for the router — used by the web and mobile api clients. */
export type AppRouterClient = RouterClient<AppRouter>;

const app = createApp(router);

// ── Erreurs 500 → Sentry (lib/sentry.ts), avec le compte et l'action ─────
// Inerte sans SENTRY_DSN. La réponse reste un 500 sobre : aucun détail
// technique ne part vers le navigateur. Les routes oRPC (/api/rpc/*) gèrent
// leurs erreurs elles-mêmes et ne passent pas ici.
app.onError(async (err, c) => {
  if (err instanceof HTTPException) return err.getResponse();
  const action = `${c.req.method} ${c.req.routePath ?? c.req.path}`;
  // Jamais le message brut : celui d'une requête refusée porte ses paramètres (lib/db-retry.ts).
  console.error(`[500] ${action} :`, safeErrorMessage(err));
  let userId: string | null = null;
  try {
    userId = (await requestSession(c.req.raw))?.user.id ?? null;
  } catch {
    /* session illisible : l'erreur part sans compte */
  }
  const path = c.req.path;
  captureServerError(err, {
    feature: path.startsWith("/api/documents/upload") ? "pdf_parsing" : path.startsWith("/api/video") ? "video_generation" : "http",
    userId,
    action,
  });
  return c.json({ error: "internal_error" }, 500);
});

// La relance du soir. Elle ne fait rien avant 19 h à Berlin, et rien du tout
// si une autre réplique a déjà pris le verrou du jour — voir
// lib/evening-reminder.ts. Sans elle, la répétition espacée écrit des
// rendez-vous que personne ne tient.
startEveningReminder();
// L'agent de rétention (lib/retention/) : un cycle toutes les 12 h entre 9 h
// et 20 h à Berlin — EN PAUSE tant que /admin/retention ne l'a pas activé.
startRetentionHeartbeat();
// Le résumé du matin : à 8 h (Berlin), un e-mail aux adresses ADMIN_EMAILS —
// « X visiteurs, Y inscriptions, Z imports, W vidéos générées » et le détail
// par vidéo. Un envoi par jour (verrou en base) — voir lib/morning-digest-job.ts.
startMorningDigest();
// Les blocages internes du verrou solveur écrits par erreur dans « Gemeldete
// Antworten » le 17 nov. 2026 : marqués traités (routes/reports.ts).
void resolveInternalGateReports();
// SymPy : une égalité de contrôle au démarrage. Sans Python (poste de développement), l'outil reste absent.
void sympyReady();

// ── Limitation de débit ───────────────────────────────────────────────────
// Montée AVANT tout le reste : une requête refusée ne doit toucher ni la
// session, ni le quota, ni le modèle.
//
// Trois règles, parce que trois menaces différentes :
//
//   • /api/auth/*  — bourrage d'identifiants et création de comptes en masse.
//     Compté par IP : à ce stade il n'y a pas encore de cookie de session.
//
//   • /api/agent/* — TOUTES les routes du modèle, pas seulement /messages.
//     exercise, formulas, video et translate coûtent autant, parfois plus.
//     C'est ici que part l'argent.
//
//   • /api/documents/upload — l'extraction de texte d'un PDF de 200 pages
//     occupe le serveur bien plus longtemps qu'une requête ordinaire.
//     Fenêtre de cinq minutes : on téléverse par rafales, pas en continu.
//
// /api/health, le webhook Stripe et /api/rpc/* ne sont volontairement pas
// limités : le premier sert aux sondes Railway, le deuxième vient de Stripe
// et doit toujours passer, le troisième est déjà borné par les quotas.
// Import, suivi d'un travail, vidéo : la lecture de la session part dès
// l'arrivée de la requête, EN MÊME TEMPS que le compteur de débit ci-dessous.
// Chaque aller-retour vers la base coûte une cinquantaine de millisecondes en
// production (mesuré le 14 nov. 2026) : les enchaîner un à un ferait dépasser
// la demi-seconde au simple dépôt d'un fichier.
for (const p of ["/api/documents/upload", "/api/documents/upload-batch", "/api/documents/:id/stream", "/api/documents/citations/*", "/api/jobs/*", "/api/video/*"]) {
  app.use(p, (c, next) => {
    if ((c.req.header("cookie") ?? "").includes("session_token")) void requestSession(c.req.raw).catch(() => {});
    return next();
  });
}
app.use("/api/auth/*", rateLimitMiddleware({ limit: 10, scope: "auth" }));
// Connexion / inscription / mot de passe : compteur par IP SEULEMENT. Le cookie
// n'y est vérifié par personne, donc un cookie forgé à chaque essai donnait un
// compteur neuf (bruteforce illimité). get-session reste sur la règle ci-dessus
// pour ne pas bloquer une Lerngruppe derrière le NAT du campus.
for (const p of ["/api/auth/sign-in/*", "/api/auth/sign-up/*", "/api/auth/forget-password", "/api/auth/request-password-reset", "/api/auth/reset-password"]) {
  app.use(p, rateLimitMiddleware({ limit: 20, scope: "auth-cred", by: "ip" }));
}
// Rapports d'erreurs du navigateur : publics, donc bornés (anti-spam de logs).
app.use("/api/errors", rateLimitMiddleware({ limit: 20, scope: "errors", by: "ip" }));
app.use("/api/csp-report", rateLimitMiddleware({ limit: 30, scope: "csp", by: "ip" }));
app.use("/api/attribution", rateLimitMiddleware({ limit: 10, scope: "attribution" }));
// Logos des établissements : publics, liste fermée, en cache — bornés quand même.
app.use("/api/logo/*", rateLimitMiddleware({ limit: 120, scope: "logo", by: "ip" }));
app.use("/api/agent/*", rateLimitMiddleware({ limit: 5, scope: "agent" }));
// Intégrité de l'app mobile (integrity/routes.ts) : défis bornés par IP ; les
// routes coûteuses classent (« report ») ou refusent (« enforce ») les requêtes
// de l'app sans jeton valide. Le site web n'est jamais concerné.
app.use("/api/app-integrity/*", rateLimitMiddleware({ limit: 20, scope: "app-integrity", by: "ip" }));
// Arcade : une partie = 1 génération (bornée comme le Fall-Check) + ~12 petits appels (question, réponse).
app.use("/api/arcade/start", rateLimitMiddleware({ limit: 5, scope: "arcade-start" }));
app.use("/api/arcade/*", rateLimitMiddleware({ limit: 90, scope: "arcade" }));
app.use("/api/explorer/*", rateLimitMiddleware({ limit: 90, scope: "explorer" }));
app.use("/api/emails/*", rateLimitMiddleware({ limit: 20, scope: "emails", by: "ip" }));
for (const p of ["/api/agent/*", "/api/arcade/start", "/api/documents/upload", "/api/documents/upload-batch", "/api/tts", "/api/auth/sign-up/*", "/api/rpc/*"]) app.use(p, appIntegrityGate());
// Règles des magasins (App Store 3.1.1, Google Play « Paiements ») : l'app
// mobile ne vend rien par Stripe. Les écrans sont masqués (mobile/lib/store-policy.ts) ;
// le serveur refuse en plus tout paiement demandé par l'app, au cas où.
for (const p of ["/api/rpc/subscriptions/createCheckout", "/api/rpc/subscriptions/createPassCheckout", "/api/rpc/subscriptions/portal", "/api/rpc/credits/purchase"]) {
  app.use(p, async (c, next) => {
    if (STORE_PLATFORMS.has(c.req.header("x-tred-platform") ?? "")) return c.json({ error: "purchases_not_in_store_app" }, 403);
    await next();
  });
}
app.use(
  "/api/documents/upload",
  rateLimitMiddleware({ limit: 10, scope: "upload", windowMs: 5 * 60_000 }),
);
// Original d'un document (lecteur PDF) : pdf.js le lit par plages d'octets,
// donc plusieurs requêtes par ouverture. Vérification des citations : une
// requête par réponse du tuteur.
app.use("/api/documents/:id/stream", rateLimitMiddleware({ limit: 300, scope: "doc-stream" }));
app.use("/api/documents/citations/*", rateLimitMiddleware({ limit: 60, scope: "citations" }));
// Import par lot (5 fichiers au plus par envoi) : la rafale est bornée ici, le
// nombre d'imports par compte dans la route, fichier par fichier.
app.use("/api/documents/upload-batch", rateLimitMiddleware({ limit: 4, scope: "upload-batch", windowMs: 5 * 60_000 }));
// Médias du Hörsaal (administrateur seulement) : jusqu'à 200 Mo par envoi.
app.use("/api/storage/upload", rateLimitMiddleware({ limit: 10, scope: "storage-upload", windowMs: 5 * 60_000 }));
// Vidéos de cours (api/videos/routes.ts) et copie depuis 9/9 : rafales bornées.
app.use("/api/videos/upload", rateLimitMiddleware({ limit: 20, scope: "video-upload", windowMs: 5 * 60_000 }));
app.use("/api/import-9sur9", rateLimitMiddleware({ limit: 20, scope: "import-9sur9", windowMs: 5 * 60_000 }));
// « Als Video erklären » : rafales bornées ici ; la limite par compte
// (5 vidéos par jour) est dans la route, une fois la session vérifiée.
app.use("/api/video/generate", rateLimitMiddleware({ limit: 5, scope: "video" }));
// La compilation LaTeX lance pdflatex ET dvisvgm — deux processus, jusqu'à
// vingt secondes de calcul, sur le serveur qui répond aussi aux questions des
// autres étudiants. Une réponse contenant quatre schémas fait quatre appels
// légitimes, d'où trente : assez large pour une conversation nourrie, assez
// étroit pour qu'une boucle ne mette pas le serveur à genoux. Le cache par
// empreinte absorbe les relectures, qui ne recompilent rien.
app.use("/api/tikz/*", rateLimitMiddleware({ limit: 30, scope: "tikz" }));
// Voix premium : facturée au caractère, donc bornée.
app.use("/api/tts", rateLimitMiddleware({ limit: 20, scope: "tts" }));
// Recherche YouTube : chaque appel coûte du quota Google et un petit modèle.
app.use("/api/youtube/search", rateLimitMiddleware({ limit: 20, scope: "youtube" }));


// Better Auth handler (Hono v4 uses single `*` wildcard).
// ── Sperre: greift vor jeder API-Anfrage ──────────────────────────────────
// Absichtlich hier und nicht in jeder einzelnen Route: eine vergessene Route
// wäre ein offenes Tor. /api/auth/* bleibt frei, damit ein gesperrtes Konto
// sich noch abmelden kann; /api/health bleibt frei für Railway.
app.use("/api/*", async (c, next) => {
  const path = new URL(c.req.url).pathname;
  // Der Stripe-Webhook ist bewusst frei: er kommt von Stripe, nicht von einem
  // angemeldeten Browser. Eine Sitzungsabfrage wäre hier sinnlos und würde bei
  // einer Störung der Auth-Datenbank Zahlungsereignisse verschlucken.
  if (
    path.startsWith("/api/auth/") ||
    path === "/api/health" ||
    path === "/api/subscriptions/webhook"
  )
    return next();

  // Lue une fois par requête : la route réutilise cette lecture (lib/request-session.ts).
  const session = await requestSession(c.req.raw);
  if (!session) return next(); // Einzelne Routen entscheiden selbst über 401.

  const access = await getAccess(session.user.id, session.user.email);
  if (!access.isActive) {
    // Sitzungen sind beim Sperren bereits gelöscht worden; falls doch noch
    // eine lebt, hier nachziehen, damit das Frontend sofort abmeldet.
    return c.json({ error: "ACCOUNT_DISABLED" }, 403);
  }
  return next();
});

// ── Registrierung: offen ──────────────────────────────────────────────────
// Kein Einladungscode mehr (offene Beta). Schutz vor Missbrauch: die
// E-Mail-Bestätigung (auth.ts), das Rate-Limit auf /api/auth und die
// Guthaben-/Kontingentgrenzen pro Konto.
app.on(["GET", "POST"], "/api/auth/*", async (c) => {
  const signUp = c.req.method === "POST" && new URL(c.req.url).pathname === "/api/auth/sign-up/email";
  // Inscription : si la base refuse l'écriture (verrou, délai dépassé), Better
  // Auth répond 422 « FAILED_TO_CREATE_USER ». On réessaie deux fois avant de
  // rendre ce refus à l'étudiant (lib/db-retry.ts). Tout autre refus — adresse
  // déjà prise, mot de passe trop court — revient au premier essai.
  const res = signUp
    ? await retryWriteRefusal(() => auth.handler(c.req.raw.clone() as Request), {
        onRetry: ({ attempt }) => console.warn(`[auth] inscription : écriture refusée par la base, nouvel essai ${attempt + 1}/3`),
      })
    : await auth.handler(c.req.raw);
  // Une inscription par e-mail réussie : on range l'origine du compte (lien
  // de campagne), sans jamais retarder ni faire échouer la réponse.
  if (signUp && res.ok) {
    const utm = utmFromHeader(c.req.header(UTM_HEADER));
    if (utm) {
      void res
        .clone()
        .json()
        .then((body) => {
          const id = (body as { user?: { id?: string } } | null)?.user?.id;
          return id ? saveAttribution(db as unknown as AttributionDb, id, utm) : null;
        })
        .catch((error) => console.error("[attribution] inscription non attribuée", (error as Error).message?.slice(0, 200)));
    }
  }
  return res;
});

// Inscription Google / Apple : le compte existe déjà quand le navigateur
// revient avec ses UTM. Accepté une seule fois, pour un compte de moins de 24 h.
app.post("/api/attribution", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
  const utm = cleanUtm(await c.req.json().catch(() => null));
  if (!utm) return c.json({ error: "invalid body" }, 400);
  const age = Date.now() - new Date(session.user.createdAt).getTime();
  if (age > 24 * 60 * 60 * 1000) return c.json({ saved: false, reason: "account_too_old" });
  const result = await saveAttribution(db as unknown as AttributionDb, session.user.id, utm);
  return c.json({ saved: result === "saved" });
});

// ── Stripe-Webhook ────────────────────────────────────────────────────────
// Absichtlich eine schlichte Hono-Route und keine oRPC-Prozedur: die
// Signaturprüfung braucht den UNVERÄNDERTEN Rohkörper (c.req.text()). Sobald
// ein Handler den Körper als JSON parst, schlägt sie dauerhaft fehl.
//
// Antwortregel: kommt der Aufruf nachweislich von Stripe, antworten wir 200 —
// auch wenn unsere Verarbeitung scheitert. Ein 500 würde Stripe zu stunden-
// langen Wiederholungen desselben fehlerhaften Ereignisses veranlassen. Der
// Fehler steht im Log, das Ereignis lässt sich im Dashboard erneut senden.
app.post("/api/subscriptions/webhook", async (c) => {
  const signature = c.req.header("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !secret) {
    console.error("[stripe] webhook: missing signature or STRIPE_WEBHOOK_SECRET");
    return c.json({ received: false }, 400);
  }

  const rawBody = await c.req.text();

  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(rawBody, signature, secret);
  } catch (err) {
    console.error("[stripe] webhook: invalid signature", err);
    return c.json({ received: false }, 400);
  }

  try {
    switch (event.type) {
      // Moyens de paiement différés (SEPA…) : la session « se termine » avant
      // l'encaissement, et Stripe confirme ensuite par async_payment_succeeded.
      case "checkout.session.async_payment_succeeded":
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;

        // Paiement unique pas encore encaissé : rien n'est livré maintenant,
        // l'événement async_payment_succeeded repassera ici.
        if (session.mode === "payment" && session.payment_status !== "paid") {
          console.log(`[stripe] session ${session.id} terminée, paiement « ${session.payment_status} » : en attente de l'encaissement`);
          break;
        }

        // ── Paiement unique : Klausur-Pass / Semester-Pass (lib/passes.ts) ──
        if (session.mode === "payment" && isPassKind(session.metadata?.pass)) {
          const passUser = session.metadata?.userId ?? session.client_reference_id ?? null;
          if (!passUser) {
            console.error("[billing] Pass payé sans compte identifiable", session.id);
            break;
          }
          await grantPass({ userId: passUser, kind: session.metadata!.pass as "klausur" | "semester", sessionId: session.id, customerId: typeof session.customer === "string" ? session.customer : (session.customer?.id ?? null) });
          break;
        }

        // ── Einmalzahlung: Credit-Paket ─────────────────────────────────
        // Die Gutschrift ist idempotent über die Session-ID als Primär-
        // schlüssel des Journals: stellt Stripe denselben Webhook zweimal zu,
        // prallt der zweite Einfügeversuch ab und das Guthaben bleibt korrekt.
        if (session.mode === "payment") {
          const userId = session.metadata?.userId ?? session.client_reference_id ?? null;
          let amount = Number(session.metadata?.credits ?? 0);

          // Bei einem Payment Link steht die Anzahl NICHT an der Session — die
          // Metadaten hängen dann am Preis. Ohne diesen Rückfall bliebe eine
          // über einen Link bezahlte Aufladung ohne Gutschrift: Geld kassiert,
          // nichts geliefert.
          if (!Number.isFinite(amount) || amount <= 0) {
            try {
              const items = await getStripe().checkout.sessions.listLineItems(session.id, {
                expand: ["data.price"],
                limit: 10,
              });
              amount = items.data.reduce((sum, item) => {
                const perUnit = Number(item.price?.metadata?.credits ?? 0);
                return sum + (Number.isFinite(perUnit) ? perUnit * (item.quantity ?? 1) : 0);
              }, 0);
            } catch (err) {
              console.error("[credits] line items unreadable", session.id, err);
            }
          }

          if (!userId || !Number.isFinite(amount) || amount <= 0) {
            console.error(
              "[credits] payment without usable metadata",
              session.id,
              session.metadata,
            );
            break;
          }

          await grantCredits({
            userId,
            amount,
            transactionId: session.id,
            description: session.metadata?.packName ?? `${amount} Credits`,
            type: "purchase",
          });
          break;
        }

        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : (session.subscription?.id ?? null);

        if (!subscriptionId) break; // Weder Abo noch Credit-Kauf.

        // Die Checkout-Session trägt die Laufzeit nicht; dafür das Abo selbst.
        const subscription = await getStripe().subscriptions.retrieve(subscriptionId);

        const userId = session.metadata?.userId ?? session.client_reference_id ?? null;
        if (userId && !subscription.metadata?.userId) {
          subscription.metadata = { ...subscription.metadata, userId };
        }

        await applySubscription(subscription);
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
        await applySubscription(event.data.object as Stripe.Subscription);
        break;

      case "customer.subscription.deleted":
        await endSubscription(event.data.object as Stripe.Subscription);
        break;

      // Abonnement mensuel payé : son stock de crédits (lib/billing.ts).
      case "invoice.paid":
        await grantRenewalCredits(event.data.object as Stripe.Invoice);
        break;

      // Prélèvement refusé : statut « past_due » et e-mail à l'étudiant (lib/billing.ts).
      case "invoice.payment_failed":
        await markPaymentFailed(event.data.object as Stripe.Invoice);
        break;

      default:
        break;
    }
  } catch (err) {
    console.error(`[stripe] webhook: handling ${event.type} failed`, err);
    return c.json({ received: true, handled: false }, 200);
  }

  return c.json({ received: true, handled: true }, 200);
});

// ── Öffentliche Konfiguration ─────────────────────────────────────────────
// Das Frontend fragt hier, ob es das Registrierungsformular überhaupt zeigt.
// ── Rapports d'erreur du navigateur ───────────────────────────────────────
// Volontairement PUBLIQUE et sans base de données : ce qui compte, c'est que
// l'erreur apparaisse dans les journaux Railway. Une table demanderait une
// migration, une purge et une page d'administration — pour une information
// que tu vas lire trois fois par semaine.
//
// Réponse 204 dans TOUS les cas : un rapport d'erreur qui échoue et déclenche
// un second rapport est une boucle qu'on ne veut pas découvrir en production.
// Rapports de la Content-Security-Policy : ce que le navigateur a bloqué (ou
// bloquerait, en « Report-Only »). Une ligne de journal, rien en base.
app.post("/api/csp-report", async (c) => {
  try {
    const raw = (await c.req.json()) as Record<string, unknown>;
    const r = (raw["csp-report"] ?? raw) as Record<string, unknown>;
    const cut = (v: unknown) => String(v ?? "").slice(0, 200);
    // Zod teste `new Function("")` au démarrage pour savoir s'il peut compiler
    // ses schémas ; refusé, il s'en passe tout seul. Ce n'est pas un blocage.
    if (r["blocked-uri"] === "eval") return c.body(null, 204);
    console.warn("[csp]", cut(r["effective-directive"] ?? r["violated-directive"]), "←", cut(r["blocked-uri"]), "sur", cut(r["document-uri"]));
  } catch {
    /* rapport illisible : ignoré */
  }
  return c.body(null, 204);
});

app.post("/api/errors", async (c) => {
  try {
    const body = (await c.req.json()) as Record<string, unknown>;
    const ip = (c.req.header("x-forwarded-for") ?? "").split(",")[0]?.trim();
    console.error(
      "[client-error]",
      JSON.stringify({
        kind: body.kind,
        area: body.area,
        message: String(body.message ?? "").slice(0, 300),
        url: body.url,
        at: body.at,
        ip,
        stack: String(body.stack ?? "").slice(0, 800),
      }),
    );
  } catch {
    /* corps illisible : rien à journaliser, rien à signaler */
  }
  return c.body(null, 204);
});

// Logo d'un établissement (lib/institution-logo.ts) : relayé par NOTRE
// serveur pour que le navigateur ne contacte aucun tiers (RGPD). 404 = pas de
// logo utilisable → le navigateur affiche le monogramme.
app.get("/api/logo/:domain", async (c) => {
  const domain = c.req.param("domain").toLowerCase();
  if (!isAllowedLogoDomain(domain)) return c.body(null, 404);
  const logo = await fetchInstitutionLogo(domain);
  if (!logo.ok) return c.body(null, 404, { "Cache-Control": "public, max-age=86400" });
  return c.body(logo.body, 200, {
    "Content-Type": logo.type,
    "Cache-Control": "public, max-age=604800, stale-while-revalidate=86400",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'",
  });
});

app.get("/api/config", (c) =>
  c.json({
    publicSignup: true,
    inviteRequired: false,
    emailVerification: mailCanReachAnyone(),
    // Ce que l'interface peut proposer : un bouton dont la clé manque est
    // masqué plutôt que de répondre « pas configuré » au clic.
    features: {
      videoSearch: youtubeConfigured(),
      explainerVideo: Boolean(process.env.ANTHROPIC_API_KEY),
      /** Le moteur de dessin est installé : l'interface propose « tableau blanc » ou « cinématique ». */
      drawnVideo: drawnVideoReady(),
      /** Vidéos conte : les langues que la voix gratuite du serveur sait dire. Vide : l'ancien format. */
      storyVoices: storyVideoReady() ? freeVoiceLanguages() : [],
      quiz: Boolean(process.env.ANTHROPIC_API_KEY),
      /** Génération de Karteikarten par l'IA (la révision marche sans clé). */
      flashcards: Boolean(process.env.ANTHROPIC_API_KEY),
      /**
       * La file d'import tourne (Redis + stockage + un worker vivant) : un lot
       * part en UN envoi (POST /api/documents/upload-batch). Sinon le
       * navigateur envoie les fichiers un par un par la route classique.
       */
      importQueue: queueReady(),
    },
  }),
);

// ── Admin ─────────────────────────────────────────────────────────────────
// Rolle kommt aus user_access; erste Vergabe über ADMIN_EMAILS in der Umgebung.
// Une seule règle, dans lib/admin-guard.ts : e-mail dans ADMIN_EMAILS ET rôle
// admin en base. Sans session : 401. Tout autre compte : 404 (jamais 403).
async function requireAdmin(c: {
  req: { raw: Request };
}): Promise<{ ok: true; userId: string } | { ok: false; status: 401 | 404 }> {
  const check = await checkAdmin(c.req.raw.headers);
  if (check.state === "admin") return { ok: true, userId: check.userId };
  return { ok: false, status: adminDenialStatus(check) };
}

/** Le corps d'un refus : rien qui dise ce qui se trouve derrière. */
const ADMIN_DENIED = { error: "NOT_FOUND" } as const;

// L'interface demande ICI si elle peut afficher l'administration, avant de
// charger la moindre page ou donnée (web/components/admin-gate.tsx).
app.get("/api/admin/session", async (c) => {
  const guard = await requireAdmin(c);
  if (!guard.ok) return c.json(ADMIN_DENIED, guard.status);
  return c.json({ ok: true });
});

// Professeur virtuel : LiveKit + stockage des médias. Répond 503 sans clés.
registerAvatarRoutes(app, requireAdmin);
// Images et vidéos générées par le tuteur, lues par leur seul propriétaire.
registerMediaRoutes(app);
// Voix premium du professeur (ElevenLabs) — inerte sans clé.
registerTtsRoutes(app);
registerAppIntegrityRoutes(app);
// Betreiber-Dashboard /admin/analytics (DB + PostHog), nur Rolle admin.
registerAnalyticsRoutes(app, requireAdmin);
registerFlashcardRoutes(app);
registerHandNoteRoutes(app);
registerCourseVideoRoutes(app);
// « Als Video erklären » : vidéo explicative sur mesure (script validé + voix).
registerVideoRoutes(app);
registerJobRoutes(app);
warmQueues();
// Co-pilote vision (V2, Pilier 3) — squelette : 501 tant que non branché.
registerVisionRoutes(app);

// Taille des files Redis (import, vidéo) : à regarder avant et pendant un pic.
app.get("/api/admin/queues", async (c) => {
  const guard = await requireAdmin(c);
  if (!guard.ok) return c.json(ADMIN_DENIED, guard.status);
  if (!queueConfigured()) return c.json({ configured: false, ready: false, queues: {} });
  try {
    return c.json({ configured: true, ready: queueReady(), queues: await queueDepths() });
  } catch (error) {
    return c.json({ configured: true, ready: false, queues: {}, error: (error as Error).message?.slice(0, 160) });
  }
});

// La ferme de rendu vidéo (GitHub Actions). Réservée à l'administration : un rendu coûte des appels payants.
app.get("/api/admin/video-render", async (c) => {
  const guard = await requireAdmin(c);
  if (!guard.ok) return c.json(ADMIN_DENIED, guard.status);
  return c.json({ configured: renderFarmConfigured(), runs: await listRenders().catch(() => []) });
});
app.post("/api/admin/video-render", async (c) => {
  const guard = await requireAdmin(c);
  if (!guard.ok) return c.json(ADMIN_DENIED, guard.status);
  const body = (await c.req.json().catch(() => null)) as { brief?: unknown; avatar?: unknown; layout?: unknown } | null;
  const out = await dispatchRender({ brief: String(body?.brief ?? ""), avatar: body?.avatar === "placeholder" ? "placeholder" : "heygen", layout: body?.layout === "standing" ? "standing" : "bubble" }).catch(() => ({ ok: false as const, reason: "github_error" as const }));
  if (out.ok) {
    console.log(`[render-farm] rendu demandé brief=${String(body?.brief).slice(0, 40)}`);
    // GitHub ne rend pas l'identifiant du rendu : l'état se lit par GET, quelques secondes plus tard.
    return c.json({ status: "queued", message: "Video wird erstellt …" }, 202);
  }
  console.warn(`[render-farm] refus reason=${out.reason} status=${"status" in out ? out.status : "-"}`);
  return c.json({ error: out.reason.toUpperCase() }, out.reason === "bad_request" ? 400 : out.reason === "not_configured" ? 503 : 502);
});

app.get("/api/admin/users", async (c) => {
  const guard = await requireAdmin(c);
  if (!guard.ok) return c.json(ADMIN_DENIED, guard.status);
  return c.json({ users: await listUsers() });
});

app.post("/api/admin/users/access", async (c) => {
  const guard = await requireAdmin(c);
  if (!guard.ok) return c.json(ADMIN_DENIED, guard.status);

  const body = (await c.req.json().catch(() => ({}))) as {
    userId?: string;
    isActive?: boolean;
    note?: string;
  };
  if (!body.userId || typeof body.isActive !== "boolean") {
    return c.json({ error: "invalid body" }, 400);
  }
  // Der eigene Zugang lässt sich nicht sperren — sonst sperrt man sich aus.
  if (body.userId === guard.userId && body.isActive === false) {
    return c.json({ error: "CANNOT_BAN_SELF" }, 400);
  }
  await setActive(body.userId, body.isActive, body.note);
  return c.json({ ok: true });
});

/**
 * Les signalements de réponses de l'IA, non traités.
 *
 * Sans cet écran, le bouton « Signaler » exigé par Google Play serait une
 * boîte aux lettres sans clé : conforme à la règle, et parfaitement inutile.
 * C'est ici qu'on voit si le tuteur dérape, et sur quel chapitre.
 */
app.get("/api/admin/reports", async (c) => {
  const guard = await requireAdmin(c);
  if (!guard.ok) return c.json(ADMIN_DENIED, guard.status);
  return c.json({ reports: await listOpenReports() });
});

app.post("/api/admin/reports/resolve", async (c) => {
  const guard = await requireAdmin(c);
  if (!guard.ok) return c.json(ADMIN_DENIED, guard.status);
  const body = (await c.req.json().catch(() => ({}))) as { id?: string };
  if (!body.id) return c.json({ error: "invalid body" }, 400);
  await resolveReport(body.id);
  return c.json({ ok: true });
});

// Streaming tutor chat — grounded in the user's documents.
// Scope resolution (in priority order):
//   documentId  -> a single document
//   subjectId   -> all documents of that Fach
//   semesterId  -> all documents in that semester
//   (neither)   -> all of the user's documents, or general-tutor mode if none.
// The chat never dead-ends: with no documents the agent answers from general
// engineering knowledge and invites an upload.
// Zeichenbudget für den Kurskontext, der pro Anfrage an das Modell geht.
// Statt "alles mitschicken" wählt ./lib/retrieval die relevanten Abschnitte aus:
// gleiche Antwortqualität, ein Bruchteil der Kosten und deutlich schneller.
const MAX_CONTEXT_CHARS = 24_000;

app.post("/api/agent/messages", async (c) => {
  // Mesure du temps de réponse (ligne [perf] à la fin du flux).
  const requestStarted = Date.now();
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);

  // Le corps d'abord : le contrôle des pièces jointes (plus bas) doit passer
  // AVANT le décompte du quota — un refus ne coûte pas une question.
  // Un corps illisible est une faute du client : 400, pas 500 (lib/json-body.ts).
  const parsed = await readJsonObject(c.req.raw);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  if (!Array.isArray(parsed.body.messages)) return c.json({ error: "invalid_body" }, 400);
  const body = parsed.body;
  const {
    messages,
    documentId,
    subjectId,
    semesterId,
    courseId,
    locale,
    examMode,
    calcMode,
    codeLang,
    studyProfile,
    hoersaal,
    conversationId,
  } = body as {
      /** L'id de la conversation côté navigateur : rattache les calculs des solveurs au chat. */
      conversationId?: string | null;
      studyProfile?: StudyProfileInput | null;
      /** Le Hörsaal web : toute la réponse au tableau (NIVEAU 7). */
      hoersaal?: boolean;
      messages: unknown[];
      documentId?: string | null;
      subjectId?: string | null;
      semesterId?: string | null;
      courseId?: string | null;
      locale?: string;
      examMode?: boolean;
      calcMode?: boolean;
      codeLang?: string;
    };

  // Un PDF joint à la question part au modèle page par page, texte ET image.
  // Mesuré le 15 nov. 2026 : un fichier d'une centaine de pages = 230 000
  // tokens, 29 s avant le premier signe de vie, 36 s avant le premier mot,
  // environ 1 $ la question. Une feuille d'exercices ou une Klausur passent ;
  // au-delà de MAX_ATTACHED_PDF_PAGES, le document a sa place dans « Meine
  // Kurse », où il est découpé, cherché et cité page par page. Le navigateur
  // fait ce contrôle à l'ajout du fichier (web/lib/pdf-pages.ts) ; celui-ci
  // vaut pour un onglet resté ouvert sur l'ancienne version.
  const attached = await attachedPdfPages(messages, countPdfPages);
  if (pdfPagesExceeded(attached.pages)) {
    return c.json(
      {
        error: "ATTACHMENT_TOO_LONG",
        message:
          `Dieses PDF hat ${attached.pages} Seiten. Zu einer Frage passen höchstens ${MAX_ATTACHED_PDF_PAGES} Seiten – ` +
          "importiere es unter „Meine Kurse“, dann durchsucht TRED das ganze Dokument und zitiert die Seite.",
        pages: attached.pages,
        max: MAX_ATTACHED_PDF_PAGES,
      },
      413,
    );
  }

  // Monatskontingent prüfen und zählen. Bewusst VOR dem Modellaufruf: die
  // Kosten entstehen beim Aufruf, nicht erst bei der fertigen Antwort. Wer das
  // Limit erreicht hat, bekommt 402 — die Oberfläche zeigt daraufhin die
  // Tarifseite. Siehe LIMITS in lib/plan.ts.
  const quota = await consume(session.user.id, "chat");
  if (!quota.ok) return c.json(quotaError(quota), 402);
  // Série de jours d'étude : une question posée marque aujourd'hui (lib/streak.ts). Jamais attendu.
  void recordStudyDay(db, session.user.id);

  // Zweite, unabhängige Schranke: der Euro-Deckel. Der Zähler oben begrenzt die
  // ANZAHL der Anfragen, dieser hier ihre GRÖSSE.
  const cap = await withinTokenCap(session.user.id);
  if (!cap.ok) return c.json(tokenCapError(cap.used, cap.cap), 402);

  // Ce qui ne dépend que du COMPTE part tout de suite, en même temps que la
  // lecture des documents ci-dessous. La base est à ~55 ms par aller-retour
  // (Turso eu-west-1 ↔ Railway europe-west4) : ces quatre lectures, faites
  // l'une après l'autre, coûtaient un quart de seconde avant le modèle.
  // Aucune ne lève — chacune a sa valeur de repli —, donc une sortie anticipée
  // (document introuvable…) ne laisse aucune promesse rejetée derrière elle.
  const uid = session.user.id;
  const masteryDb = db as unknown as MasteryDb;
  const personal = Promise.all([
    // Sprache: was der Client mitschickt, sonst die im Konto gespeicherte.
    // Ohne den Rückfall antwortet der Tutor auf Deutsch, obwohl der Studierende
    // seine Oberfläche auf Französisch gestellt hat.
    db
      .select({ locale: userAccess.locale })
      .from(userAccess)
      .where(eq(userAccess.userId, uid))
      .limit(1)
      .then((r) => r[0]?.locale ?? "de")
      .catch(() => "de"),
    // Ce que le tuteur a retenu de cette personne. Une requête, plafonnée à
    // huit lignes : au-delà, le prompt s'allonge sans que la réponse gagne.
    openGaps(uid),
    // Les trois concepts les plus fragiles de CE compte (lib/concept-mastery.ts) :
    // le tuteur ralentit et vise l'erreur typique. Ne lève pas si la table manque.
    weakestConcepts(masteryDb, uid, 3).catch(() => []),
    // Style VARK choisi dans les réglages. Ne lève jamais (→ « interactive »).
    readLearningStyle(uid),
    // Professeur choisi (vestiaire). Ne lève jamais (→ « genius »).
    readProfessor(uid),
    // Prénom donné au professeur (« Dein Professor »). Ne lève jamais (→ aucun).
    readProfessorCustom(uid).then((c) => c.name),
  ]);

  let rows;
  let contextLabel = "Alle Kurse";

  // Les cours suivis, lus une fois. Ils élargissent CHAQUE portée : un
  // étudiant qui vient de s'inscrire n'a aucun document à lui, et c'est
  // précisément celui-là qu'il faut pouvoir servir.
  const mesCours = await myCourseIds(session.user.id);
  const lisible = visibleDocuments(session.user.id, mesCours);

  if (documentId) {
    rows = await db
      .select()
      .from(document)
      .where(and(eq(document.id, documentId), lisible))
      .limit(1);
    if (!rows[0]) return c.json({ error: "document not found" }, 404);
    contextLabel = rows[0].title;
  } else if (courseId) {
    // Les cours partagés sont fermés (12 nov. 2026, UrhG) : plus aucune
    // question ne porte sur les documents d'un autre étudiant.
    return c.json({ error: "Feature disabled" }, 403);
  } else if (subjectId) {
    // Un Fach : le script, les exercices et les anciennes klausuren ensemble.
    // C'est la portée que demande une vraie question de révision — « explique
    // -moi la loi des mailles » n'appartient à aucun fichier en particulier.
    rows = await db
      .select()
      .from(document)
      .where(
        and(
          eq(document.subjectId, subjectId),
          eq(document.userId, session.user.id),
        ),
      );
    const fach = await db
      .select()
      .from(subject)
      .where(and(eq(subject.id, subjectId), eq(subject.userId, session.user.id)))
      .limit(1);
    if (!fach[0]) return c.json({ error: "subject not found" }, 404);
    contextLabel = fach[0].name;
  } else if (semesterId) {
    rows = await db
      .select()
      .from(document)
      .where(
        and(
          eq(document.semesterId, semesterId),
          eq(document.userId, session.user.id),
        ),
      );
    const sem = await db
      .select()
      .from(semester)
      .where(and(eq(semester.id, semesterId), eq(semester.userId, session.user.id)))
      .limit(1);
    contextLabel = sem[0]?.name ?? "Semester";
  } else {
    // « Alle Kurse » : les miens ET ceux que ma promotion a partagés. C'est la
    // portée par défaut, donc celle que voit un étudiant qui vient d'arriver
    // et n'a encore rien déposé.
    rows = await db.select().from(document).where(lisible);
  }

  // Nur die für die aktuelle Frage relevanten Abschnitte mitschicken.
  const lastUserText = (() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i] as { role?: string; parts?: unknown[] };
      if (m?.role !== "user" || !Array.isArray(m.parts)) continue;
      return m.parts
        .map((p) => {
          const part = p as { type?: string; text?: string };
          return part?.type === "text" ? (part.text ?? "") : "";
        })
        .join(" ")
        .slice(0, 2000);
    }
    return "";
  })();

  const { sources } = selectRelevantContext(
    rows.map((d) => ({ id: d.id, title: d.title, kind: d.kind, content: d.textContent })),
    lastUserText,
    MAX_CONTEXT_CHARS,
  );

  // Langue enregistrée, lacunes, concepts fragiles, style, professeur : lus
  // plus haut, pendant la lecture des documents.
  const [storedLocale, gaps, weakest, learningStyle, professor, professorName] = await personal;

  // Domain-Based Agent universel (lib/domains/) : matière → famille (méthode
  // du droit, de la médecine, de l'éco… ; niveau scolaire) → spécialisation
  // avancée (sous-domaine, mode Vorlesung, Skripte d'abord), puis l'indice de
  // solveur et le module de la matière (prompts/).
  const level = (studyProfile as { level?: unknown } | null | undefined)?.level;
  const routing = domainContext(lastUserText, { contextLabel, level });
  const fach = routing.guess;
  const curriculum = routing.school ? "highschool" : curriculumFor(studyProfile);
  const fachHint = [...routing.hints, domainHint(fach), domainPackText(fach, curriculum)].filter(Boolean).join("\n\n");

  // Collatz + un nombre : le serveur calcule tout de suite (lib/fast-path.ts),
  // le graphique part avant le premier token et le modèle n'a qu'à expliquer.
  const fast = resolveFastPath(lastUserText);
  // Le bon modèle et le bon temps de réflexion pour CETTE question.
  const routed = routeChat({
    text: lastUserText,
    hasAttachments: lastUserHasAttachment(messages),
    domain: fach.domain,
    examMode: examMode === true,
    calcMode: calcMode === true,
  });
  // Déjà calculé : plus rien à raisonner, seulement à expliquer.
  // Question technique : le PREMIER pas du modèle est un appel d'outil imposé
  // (lib/solver-gate.ts). L'API le refuse avec le raisonnement étendu, donc
  // ce tour tourne sans lui (et à température 0, lib/precision.ts).
  // Schaltplan : netlists confirmées dans le fil (lib/circuit/netlist.ts).
  const circuitGate = netlistGate(Array.isArray(messages) ? messages : []);
  const forceFirst = !fast && mustCallToolFirst({ text: lastUserText, domain: fach.domain, hasAttachments: lastUserHasAttachment(messages) });
  const route = fast
    ? { ...routed, tier: "concept" as const, thinking: "off" as const, reason: `fast-path ${fast.name}` }
    : forceFirst
      ? { ...routed, thinking: "off" as const, reason: `${routed.reason} · outil imposé` }
      : circuitGate.justConfirmed
        ? { ...routed, thinking: "off" as const, reason: `${routed.reason} · netlist confirmée` }
        : routed;
  const timer = createStreamTimer(requestStarted);
  const usage = { steps: 0, input: 0, cacheRead: 0, cacheWrite: 0, output: 0 };
  // Garde « résultat sans solveur » : outils et texte de toute la réponse.
  const turnTools: string[] = [];
  let turnText = "";

  // ── Schéma photographié : deux lectures comparées (lib/circuit/vision-read.ts)
  // D'accord → le tuteur reporte cette netlist ; pas d'accord → il fait
  // vérifier les connexions en litige. Échec ou autre image : rien ne change.
  const image = fast ? null : firstAttachedImage(pruneHistoryFiles(messages));
  const readStarted = Date.now();
  const schematic = image
    ? await readSchematic(image.bytes, image.mediaType, { signal: c.req.raw.signal }).catch(() => null)
    : null;
  if (image) {
    console.log(
      `[schaltplan] user=${session.user.id.slice(0, 8)} lecture=${schematic?.kind ?? "aucune"}` +
        (schematic?.kind === "disputed" ? ` litige=${schematic.disputed.length}` : "") +
        ` ${Date.now() - readStarted}ms`,
    );
  }

  // Le verrou : la double lecture au tour de la photo, puis la dernière carte
  // verrouillée du fil aux tours suivants (la photo n'y est plus jointe).
  // Interrupteur, diode… : la netlist ne sait pas les porter, donc ni carte ni verrou.
  const lockable = schematic?.kind === "agreed" && !beyondNetlist(schematic.reading);
  const netlistLock: NetlistLock | null =
    schematic?.kind === "agreed" && lockable
      ? { elemente: schematic.reading.elemente, unklar: schematic.reading.unklar, userText: "", plan: planOf(schematic.reading), kontext: contextOf(schematic.reading), ...(schematic.reading.schalter.length ? { schalter: schematic.reading.schalter } : {}) }
      : image
        ? null
        : lockFromHistory(Array.isArray(messages) ? messages : [], lastUserText);
  // Aux tours suivants d'un schéma à interrupteur, les valeurs par position sont recalculées et redonnées.
  const lockNote = schematic
    ? schematicNote(schematic)
    : netlistLock
      ? netlistLock.schalter?.length
        ? `${LOCK_FOLLOWUP_NOTE}${contextNote(netlistLock.kontext ?? {})}\nDie Schaltung enthält einen Schalter: schaltung_berechnen NICHT aufrufen, keine Bestätigung verlangen.\n${solved(netlistLock)}`
        : `${LOCK_FOLLOWUP_NOTE}${contextNote(netlistLock.kontext ?? {})}`
      : null;

  const agentOptions: Parameters<typeof buildTutorAgent>[0] = {
    route,
    precomputedNote: [fast?.modelNote, lockNote].filter(Boolean).join("\n\n") || null,
    // Rigueur en sciences (lib/precision.ts) : température 0 sans
    // raisonnement, et le solveur à appeler pour CETTE question.
    temperature: samplingTemperature({ domain: fach.domain, thinking: route.thinking, text: lastUserText }),
    solverDuty: fast ? null : solverDutyNote({ text: lastUserText, domain: fach.domain }),
    domainHint: fachHint || null,
    // Le profil d'études, puis l'ancrage réel (lib/real-world.ts) : un exemple
    // de la filière par concept abstrait, et une mission pratique en fin de thème.
    studyProfile: [studyProfileHint(studyProfile), realWorldRules(studyProfile, { examMode: examMode === true })].filter(Boolean).join("\n\n") || null,
    learningStyle,
    professor,
    professorName,
    sources,
    // L'inventaire complet, pas seulement les extraits retenus. `sources` peut
    // n'en contenir que cinq sur neuf selon la question ; sans cette liste, le
    // tuteur ne peut pas savoir que les quatre autres existent et répond
    // « je ne l'ai pas » sur un fichier visible dans la barre latérale.
    inventory: rows.map((d) => ({
      title: d.title,
      kind: d.kind,
      pageCount: d.pageCount,
    })),
    contextLabel,
    locale: locale ?? storedLocale,
    // Sans nom saisi, `user.name` contenait l'e-mail : le tuteur ne le prononce pas.
    studentName: realName(session.user.name, session.user.email),
    examMode: examMode === true,
    calcMode: calcMode === true,
    board: hoersaal === true,
    codeLang: codeLang === "matlab" ? "matlab" : "python",
    // Bild-/Videogenerierung (Replicate) — nur wenn REPLICATE_API_TOKEN gesetzt ist.
    media: replicateConfigured()
      ? (input) => generateMedia({ userId: uid, ...input })
      : undefined,
    // Vérification symbolique : seulement si SymPy a répondu au contrôle de démarrage (lib/sympy-verify.ts).
    sympy: sympyIsReady() ? async (gleichung) => verdictForTutor(await verifyMath(gleichung)) : undefined,
    // Chaque calcul réussi est conservé : « Als Video erklären » s'appuie dessus.
    onSolver: (run) => recordSolverRun(uid, typeof conversationId === "string" ? conversationId.slice(0, 100) : null, run),
    // Schaltplan als Bild/PDF : rechnen nur mit einer bestätigten Netzliste
    // (lib/circuit/netlist.ts). Gelesen aus dem Verlauf, den der Browser schickt.
    netlistGate: circuitGate,
    // Deux lectures concordantes : la netlist affichée est celle-là, pas celle du tuteur.
    lockedSchematic: netlistLock,
    // Premier pas imposé : un solveur, ou la sortie honnête « kein_loeser_vorhanden ».
    // Deux lectures concordantes : le premier pas EST la carte de la netlist.
    // Sans elle, rien n'est verrouillé pour les messages suivants (essai du
    // 24 nov. : une fois sur deux, le tuteur ne l'affichait pas).
    // Netlist confirmée à l'instant : le premier pas EST le calcul, sur cette
    // netlist exacte (le 24 nov., le tuteur a répondu « le solveur n'est pas
    // disponible » au lieu de calculer).
    forceTools: forceFirst
      ? firstCallForce()
      : lockable
        ? { tools: ["schaltplan_erfassen"], until: ["schaltplan_erfassen"] }
        : circuitGate.justConfirmed
          ? { tools: ["schaltung_berechnen"], until: ["schaltung_berechnen"] }
          : undefined,
    memory: {
      open: gaps,
      note: (input) => noteGap(uid, { ...input, semesterId: semesterId ?? null }),
      resolve: (label) => resolveGap(uid, label),
    },
    // Mode socratique du Hörsaal : des questions et des indices, pas la
    // solution — sauf le tour où l'étudiant clique « Ich gebe auf ».
    socratic: socraticFlags(body),
    // Le compte est celui de la session : l'outil ne peut signaler que pour lui.
    mastery: {
      weakest,
      // prettier-ignore
      signal: (input) => recordMastery(masteryDb, uid, input)
        .then((result) => {
          // « Gestern hast du X Fragen gemeistert » (Dein Briefing) : une réponse jugée juste, +1 au compteur du jour.
          if (result.saved && input.outcome === "richtig") void bumpMastered(masteryDb as BriefingDb, uid);
          return result;
        })
        .catch(() => ({ saved: false as const, reason: "invalid" as const })),
    },
    /**
     * La recherche porte sur `rows` — TOUT le corpus visible — et non sur
     * `sources`, qui n'en est qu'un extrait de 24 000 caractères choisi par
     * correspondance de mots.
     *
     * C'est là toute la différence. Le contexte initial reste ce qu'il était,
     * pour que les questions simples n'aient rien à demander ; mais quand le
     * tuteur ne trouve pas, il peut désormais aller lire les 64 000 caractères
     * restants au lieu de conclure qu'ils n'existent pas.
     *
     * Rien n'est relu en base : `rows` est déjà en mémoire. La recherche est
     * lexicale et locale, donc instantanée et sans coût.
     */
    search: (requete, titre) =>
      chercherDansDocuments(
        rows.map((d) => ({ id: d.id, title: d.title, kind: d.kind, content: d.textContent })),
        requete,
        titre,
      ),
  };
  const agent = buildTutorAgent(agentOptions);

  // Tout ce qui précède l'appel du modèle : réception du corps (un fichier
  // joint sur un réseau de téléphone), lectures en base, choix des extraits.
  const prepMs = Date.now() - requestStarted;
  const announced = Number(c.req.header("content-length"));
  const bodyBytes = Number.isFinite(announced) && announced > 0 ? announced : null;

  // Un signalement dans « Gemeldete Antworten » (tableau de bord admin).
  const signaler = (excerpt: string, note: string) =>
    void db
      .insert(contentReport)
      .values({
        id: `rep_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`,
        userId: session.user.id,
        conversationId: null,
        messageId: null,
        reason: "wrong",
        excerpt,
        note,
        locale: locale ?? "de",
      })
      .catch(() => {
        /* Un signalement qui échoue ne doit pas casser la réponse en cours.
           Le console.error qui le précède reste, lui. */
      });

  const runAgent = (a: typeof agent, abortSignal: AbortSignal) => createAgentUIStream({
    agent: a,
    abortSignal,
    uiMessages: pruneHistoryFiles(messages),
    // \( \) et \[ \] → $ et $$ avant l'envoi : remark-math, côté client,
    // ne lit que ces deux délimiteurs (lib/math-delimiters.ts).
    experimental_transform: mathDelimiterTransform(),
    // Echte Abrechnung: jeder Schritt des Werkzeug-Loops meldet seinen
    // Verbrauch. Feuern und vergessen — ein Schreibfehler darf den laufenden
    // Stream nicht abbrechen.
    onStepEnd: (step: {
      usage?: {
        outputTokens?: number;
        inputTokens?: number;
        inputTokenDetails?: { cacheReadTokens?: number; cacheWriteTokens?: number };
      };
      text?: string;
      finishReason?: string;
      toolCalls?: ({ toolName?: string } | undefined)[];
    }) => {
      void addOutputTokens(session.user.id, step.usage?.outputTokens ?? 0);
      usage.steps += 1;
      usage.input += step.usage?.inputTokens ?? 0;
      usage.cacheRead += step.usage?.inputTokenDetails?.cacheReadTokens ?? 0;
      usage.cacheWrite += step.usage?.inputTokenDetails?.cacheWriteTokens ?? 0;
      usage.output += step.usage?.outputTokens ?? 0;

      // Une ligne par étape : sans elle, une réponse vide (boucle d'outils
      // jusqu'à stepCountIs(8)) ne laisse aucune trace dans les logs.
      // Ni texte ni contenu des outils : seulement la forme de l'étape.
      console.log(
        `[agent] user=${session.user.id.slice(0, 8)} finish=${step.finishReason ?? "?"}` +
          ` tools=${(step.toolCalls ?? []).map((tc) => tc?.toolName ?? "?").join(",") || "-"}` +
          ` text=${(step.text ?? "").length}c out=${step.usage?.outputTokens ?? 0}tok` +
          // Tafel : le modèle a-t-il produit le format NIVEAU 7 ? (compte seulement)
          ` reasoning=${/\[\[\s*REASONING\s*\]\]/i.test(step.text ?? "") ? "yes" : "no"}` +
          ` steps=${((step.text ?? "").match(/^\s*@@STEP:/gm) ?? []).length}`,
      );

      // ── Le garde-fou ────────────────────────────────────────────────
      //
      // Les tests verrouillent ce que le prompt DIT ; ils ne peuvent rien
      // contre un modèle qui désobéit à une instruction correcte. Ici on lit
      // ce qui a réellement été produit.
      //
      // On ne réécrit rien : le texte est déjà à l'écran, et le corriger en
      // cours de route serait pire. On le SIGNALE, ce qui fait remonter la
      // panne dans « Gemeldete Antworten » au lieu de la laisser invisible.
      // Rigueur en sciences (lib/precision.ts) : un résultat chiffré sorti
      // sans aucun solveur sur toute la réponse. Vérifié à la dernière étape,
      // quand on connaît tous les outils appelés.
      for (const tc of step.toolCalls ?? []) if (tc?.toolName) turnTools.push(tc.toolName);
      turnText += step.text ?? "";
      if (!fast && step.finishReason && step.finishReason !== "tool-calls") {
        const skip = detectSolverSkip({ question: lastUserText, toolNames: turnTools, answer: turnText });
        if (skip) {
          console.error(`[garde] ${skip.label} — outils=${turnTools.join(",") || "-"}`);
          signaler(skip.excerpt, `[automatique] ${skip.label} — aucun solveur appelé pour une question de calcul`);
        }
      }

      const denial = detectDocumentDenial(step.text ?? "", rows.length);
      if (!denial) return;

      console.error(
        `[garde] le tuteur a nié ${rows.length} document(s) — ${denial.label}`,
      );
      signaler(denial.excerpt, `[automatique] ${denial.label} — ${rows.length} document(s) étaient fournis`);
    },
  });

  // ── Verrou « pas de résultat sans solveur » (lib/solver-gate.ts) ───────
  // Question de calcul : le texte est retenu ligne par ligne tant qu'aucun
  // solveur n'a été appelé. Un résultat calculé à la main arrête le modèle
  // AVANT d'atteindre l'écran, puis un second essai démarre avec l'appel
  // d'un solveur imposé (toolChoice "required", sans raisonnement étendu :
  // l'API refuse les deux ensemble).
  const duty = agentOptions.solverDuty ?? null;

  // ── Garde-fou du raisonnement (lib/reasoning-watchdog.ts) ───────────────
  // Ni mot ni outil après le délai : le premier essai est coupé et la même
  // question repart sans raisonnement étendu, dans le même flux.
  const firstAttempt = async (signal: AbortSignal) => {
    if (route.thinking !== "adaptive") return runAgent(agent, signal);
    return reasoningWatchdog({
      maxMs: reasoningMaxMs(),
      signal,
      first: (s) => runAgent(agent, s),
      fallback: (s) => {
        turnTools.length = 0;
        turnText = "";
        const direct = buildTutorAgent({
          ...agentOptions,
          route: { ...route, thinking: "off" },
          temperature: samplingTemperature({ domain: fach.domain, thinking: "off", text: lastUserText }),
        });
        return runAgent(direct, s);
      },
      onTimeout: ({ ms }) => {
        console.warn(`[garde] user=${session.user.id.slice(0, 8)} raisonnement sans réponse après ${Math.round(ms / 1000)} s — relancé sans raisonnement étendu`);
      },
    });
  };

  const gate = solverGateStream({
    question: lastUserText,
    enabled: solverGateEnabled(lastUserText, Boolean(fast)),
    locale: locale ?? storedLocale,
    signal: c.req.raw.signal,
    first: (signal) => firstAttempt(signal),
    retry: (signal) => {
      // Le premier essai est jeté : le garde d'après coup ne lit que le second.
      turnTools.length = 0;
      turnText = "";
      const forced = buildTutorAgent({
        ...agentOptions,
        route: { ...route, thinking: "off" },
        temperature: 0,
        solverDuty: [duty, SOLVER_RETRY_NOTE].filter(Boolean).join("\n\n"),
        forceTools: retryForce(duty),
      });
      return runAgent(forced, signal);
    },
    // Rattrapage interne réussi : journal du serveur seulement. Rien dans
    // « Gemeldete Antworten », qui ne montre que ce qui a atteint l'écran.
    // Ni la question ni la réponse dans le journal : seulement la forme.
    onBlocked: ({ excerpt }) => {
      console.warn(`[verrou] user=${session.user.id.slice(0, 8)} calcul sans solveur coupé avant affichage (${excerpt.length} c), relancé avec solveur imposé — outil imposé au 1er pas : ${forceFirst ? "oui" : "non"}`);
    },
  });

  const streamResponse = createUIMessageStreamResponse({
    stream: fast ? withFastPathResult(await runAgent(agent, c.req.raw.signal), fast) : gate.stream,
  });

  // Battement toutes les 5 s pendant les silences (réflexion longue) : sans
  // lui, la connexion tombait avant la fin de la première étape. Et une ligne
  // de log si le navigateur coupe — c'est elle qui manquait pour diagnostiquer.
  return withSseHeartbeat(
    streamResponse,
    5000,
    ({ aborted, ms }) => {
      if (aborted) {
        console.warn(
          `[agent] user=${session.user.id.slice(0, 8)} connexion fermée par le client après ${Math.round(ms / 1000)} s`,
        );
      }
      // Une ligne par réponse : délai avant le premier signe de vie, avant le
      // premier mot, durée totale, et ce que le cache a réellement servi.
      const before = { prepMs, bodyBytes, pdfPages: attached.pages };
      console.log(perfLine({ route, marks: timer.marks(), totalMs: Date.now() - requestStarted, usage, aborted, before }));
    },
    (chunk) => timer.observe(chunk),
  );
});

// Pièces jointes des questions passées : lib/chat-attachments.ts
// (`pruneHistoryFiles`, partagée avec le navigateur, qui élague avant l'envoi).

// Translate an existing conversation into the selected UI language, so a
// student can flip the language toggle and have the whole exchange follow —
// while preserving formulas, diagrams, source markers and German Fachbegriffe.
const TR_LANG: Record<string, string> = {
  de: "Deutsch",
  fr: "Französisch (français)",
  en: "Englisch (English)",
  es: "Spanisch (español)",
};

app.post("/api/agent/translate", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);

  const body = (await c.req.json()) as {
    texts?: { id: string; content: string }[];
    target?: string;
  };
  const target = TR_LANG[body.target ?? ""] ? (body.target as string) : "de";
  const targetLabel = TR_LANG[target];
  const texts = Array.isArray(body.texts) ? body.texts.slice(0, 80) : [];
  if (texts.length === 0) return c.json({ results: [] });

  const system = `
    Du bist ein Fachübersetzer für Ingenieurwissenschaften. Übersetze den
    gegebenen Text nach: ${targetLabel}.

    ABSOLUT UNVERÄNDERT ERHALTEN (niemals übersetzen, verschieben oder löschen):
    - Alle Marker in doppelten eckigen Klammern, exakt wie sie sind:
      [[OFFICIAL]] [[/OFFICIAL]] [[AEROSTUDY]] [[/AEROSTUDY]]
      [[REASONING]] [[/REASONING]]
    - Zeilen, die mit "@@STEP:" beginnen: das Präfix "@@STEP:" bleibt; NUR den
      Titel dahinter übersetzen.
    - Alle LaTeX-Formeln (Inhalt zwischen $...$ und $...$) unverändert.
    - Alle Code-Blöcke, insbesondere \`\`\`mermaid, \`\`\`chart und \`\`\`tikz,
      komplett unverändert (auch deren Inhalt/JSON/LaTeX-Code).
    - Markdown-Struktur, Seitenzitate (z. B. "Seite 12"), Zahlen und Einheiten.

    DEUTSCHE FACHBEGRIFFE (z. B. Flächenträgheitsmoment, Querkraft,
    Biegemoment, Spannung, Auftrieb, Wirkungsgrad) bleiben auf DEUTSCH stehen —
    übersetze nur den umgebenden Fließtext.

    Wenn der Text bereits in ${targetLabel} ist, gib ihn unverändert zurück.
    Gib AUSSCHLIESSLICH den übersetzten Text zurück — keine Einleitung, keine
    Anführungszeichen, keine Erklärung.
  `;

  const model = gateway(PRIMARY_MODEL);

  let hits = 0;
  let misses = 0;

  const results = await Promise.all(
    texts.map(async (item) => {
      if (!item.content.trim()) return { id: item.id, content: item.content };

      // Cache zuerst. Derselbe Absatz eines Skripts wird von jedem Studierenden
      // derselben Vorlesung angefragt — ohne das hier bezahlt man dieselbe
      // Übersetzung hundertmal.
      const cached = await getCachedTranslation(item.content, target);
      if (cached) {
        hits += 1;
        return { id: item.id, content: cached };
      }
      misses += 1;

      try {
        const { text } = await generateText({
          model,
          system,
          prompt: item.content,
        });
        const out = text.trim() || item.content;
        // Feuern und vergessen: das Ergebnis liegt vor, der Cache darf es nicht
        // aufhalten.
        void putCachedTranslation(item.content, target, out);
        return { id: item.id, content: out };
      } catch {
        return { id: item.id, content: item.content };
      }
    }),
  );

  return c.json({ results });
});

// Klausur-Simulation : la correction d'une Klausur rendue. Le modèle propose des
// points par tâche d'après la Musterlösung et le Bewertungsschema ; le code les
// borne (lib/exam-grade.ts). Pas de quota « exercice » en plus : la Klausur a
// déjà été comptée à sa génération ; seul le plafond de tokens s'applique.
app.post("/api/agent/exam-grade", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
  const parsed = gradeRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "BAD_REQUEST" }, 400);
  const { tasks, solution, scale } = parsed.data;
  const total = tasks.reduce((n, t) => n + t.points, 0);
  const toGrade = tasksToGrade(tasks);
  // Copie blanche : 0 partout, sans appel au modèle.
  if (toGrade.length === 0) return c.json({ grades: clampGrades(tasks, []), total, ...germanGrade(0, total) });

  const cap = await withinTokenCap(session.user.id);
  if (!cap.ok) return c.json(tokenCapError(cap.used, cap.cap), 402);
  try {
    const { system, prompt } = buildGradePrompt({ tasks: toGrade, solution, scale });
    const { object, usage } = await generateObject({ model: gateway(PRIMARY_MODEL), schema: gradeModelSchema, system, prompt, abortSignal: AbortSignal.timeout(120_000) });
    void addOutputTokens(session.user.id, usage?.outputTokens ?? 0);
    const grades = clampGrades(tasks, object.grades);
    const points = grades.reduce((n, g) => n + g.points, 0);
    return c.json({ grades, total, ...germanGrade(points, total) });
  } catch (err) {
    console.error("[exam-grade] failed", (err as Error).message?.slice(0, 200));
    return c.json({ error: "GRADING_FAILED" }, 502);
  }
});

// Generate a course-styled exercise (or a full practice Klausur) grounded in
// the student's documents. Returns structured JSON so the UI can show the
// statement, an answer space, points, and a hideable model solution.

app.post("/api/agent/exercise", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);

  const body = (await c.req.json()) as {
    mode?: "exercise" | "klausur";
    subject?: string;
    chapter?: string;
    difficulty?: "easy" | "medium" | "hard";
    type?: "application" | "proof" | "analysis";
    semesterId?: string | null;
    documentId?: string | null;
    basedOnId?: string | null;
    locale?: string;
  };
  const mode = body.mode === "klausur" ? "klausur" : "exercise";
  // Repli qui NOMME la langue au lieu de basculer en allemand sans le dire.
  const { code: locale, label: langLabel } = langOf(body.locale);

  // Resolve grounding documents. A specific document / basedOn Klausur wins;
  // otherwise scope by semester, else all of the user's documents.
  // La même règle de visibilité que le chat : mes documents, plus ceux que ma
  // promotion a partagés dans les cours que je suis. Sans cette ligne, un
  // étudiant qui a rejoint un cours sans rien déposer ne pourrait générer
  // aucun exercice — exactement la personne qu'il faut servir en premier.
  const lisibleEx = visibleDocuments(
    session.user.id,
    await myCourseIds(session.user.id),
  );

  const targetId = body.basedOnId || body.documentId || null;
  let rows;
  if (targetId) {
    rows = await db
      .select()
      .from(document)
      .where(and(eq(document.id, targetId), lisibleEx))
      .limit(1);
  } else if (body.semesterId) {
    rows = await db
      .select()
      .from(document)
      .where(
        and(
          eq(document.semesterId, body.semesterId),
          eq(document.userId, session.user.id),
        ),
      );
  } else {
    rows = await db.select().from(document).where(lisibleEx);
  }

  // ZÉRO EXERCICE GÉNÉRIQUE (23 nov. 2026) : sans aucun document lisible, on ne
  // demande rien au modèle — il inventerait un exercice qui ne ressemble à
  // aucun cours. L'étudiant est invité à déposer ses Übungsblätter / Altklausuren.
  // Vérifié AVANT le quota : un refus ne coûte rien à l'étudiant.
  if (!rows.some((d) => d.textContent.trim().length > 0)) return c.json({ error: "NO_DOCUMENTS" }, 422);

  const quota = await consume(session.user.id, "exercise");
  if (!quota.ok) return c.json(quotaError(quota), 402);

  const cap = await withinTokenCap(session.user.id);
  if (!cap.ok) return c.json(tokenCapError(cap.used, cap.cap), 402);

  const { sources: exSources } = selectRelevantContext(
    rows.map((d) => ({ title: d.title, kind: d.kind, content: d.textContent })),
    [body.subject, body.chapter, body.type].filter(Boolean).join(" "),
    MAX_CONTEXT_CHARS,
  );
  const docBlock = exSources
    .map((d) => `-- ${d.title} (${d.kind}) --\n${d.content}`)
    .join("\n\n");

  // ── Stilvorlage : « typiquement comme le prof » ────────────────────────
  // Le serveur cherche LUI-MÊME une Altklausur (à défaut un Übungsblatt) dans
  // les documents visibles. Pas d'appel d'outil laissé au modèle : la
  // recherche est garantie, instantanée, et c'est le serveur — pas le modèle —
  // qui dit à l'interface si l'exercice repose vraiment sur un document.
  const styleCandidates = (
    targetId
      ? rows
      : await db
          .select()
          .from(document)
          .where(
            body.semesterId
              ? and(lisibleEx, eq(document.semesterId, body.semesterId))
              : lisibleEx,
          )
  ).filter((d) => d.kind === "klausur" || d.kind === "uebung");
  const styleQuery = [body.subject, body.chapter].filter(Boolean).join(" ");
  const styleDoc = pickStyleReference(styleCandidates, styleQuery);
  const styleBlock = styleDoc
    ? `STILVORLAGE — ${styleDoc.kind === "klausur" ? "Altklausur" : "Übungsblatt"} des Lehrenden: "${styleDoc.title}"\n${wellFormed(styleDoc.textContent.slice(0, STYLE_SAMPLE_CHARS))}`
    : "";

  // « klausurnah » ne dit rien à un modèle : il produisait un exercice
  // d'application propre mais scolaire. Ce qui distingue une vraie épreuve
  // d'ingénieur, ce n'est pas la longueur du calcul — c'est qu'il faut
  // CHOISIR une méthode, que toutes les données ne sont pas fournies, et
  // qu'une partie de la note porte sur l'interprétation du résultat.
  const diffLabel =
    body.difficulty === "easy"
      ? "leicht: Grundlagen, eine Formel, ein Rechenschritt. Zum Warmwerden."
      : body.difficulty === "hard"
        ? [
            "schwer, auf echtem Klausurniveau einer deutschen Hochschule:",
            "• mehrere Teilaufgaben, die aufeinander aufbauen (a → b → c);",
            "• die Methode ist NICHT vorgegeben — der/die Studierende muss sie wählen;",
            "• mindestens eine Größe muss aus einer Randbedingung selbst bestimmt werden;",
            "• eine Teilaufgabe verlangt eine INTERPRETATION statt einer Zahl",
            "  (Größenordnung, Plausibilität, Grenzfall, was passiert wenn ...);",
            "• eine Zahlenangabe darf überflüssig sein — Klausuren geben nicht nur",
            "  das Nötige. NICHT erwähnen, dass sie überflüssig ist.",
          ].join("\n")
        : "mittel: zwei bis drei Schritte, Methode erkennbar, alle Angaben vorhanden.";
  const typeLabel =
    body.type === "proof"
      ? "Herleitung / Beweis"
      : body.type === "analysis"
        ? "Analyse / Diskussion"
        : "Anwendung / Rechenaufgabe";

  const klausurRule =
    mode === "klausur"
      ? [
          "- Erzeuge 3-5 Aufgaben mit Punkten, die sich zu 100 summieren, plus ein Bewertungsschema.",
          "- BEARBEITUNGSZEIT oben angeben (90 oder 120 Minuten) und die Punkte so verteilen,",
          "  dass sie realistisch erreichbar ist: etwa ein Punkt pro Minute.",
          "- Die Aufgaben decken VERSCHIEDENE Kapitel ab, nicht dreimal dasselbe Thema.",
          "- Genau eine Aufgabe ist bewusst leicht (Einstieg), genau eine deutlich schwer.",
          "- Zulässige Hilfsmittel nennen (Formelsammlung, Taschenrechner)."
        ].join("\n")
      : "- Genau EINE zusammenhaengende Aufgabe (ggf. mit Teilaufgaben a, b, c).";
  const modeWord = mode === "klausur" ? "Übungsklausur" : "Übungsaufgabe";

  const system = `Du bist TRED, ein Professor für Ingenieurwissenschaften. Erstelle ${mode === "klausur" ? "eine vollständige Übungsklausur" : "eine Übungsaufgabe"} im STIL und auf Basis der bereitgestellten Kursunterlagen.

Sprache der Ausgabe: ${langLabel}. Deutsche Fachbegriffe (Flächenträgheitsmoment, Querkraft, Biegemoment, Spannung, Wirkungsgrad ...) bleiben immer auf Deutsch.

ANFORDERUNGEN:
- Fach: ${body.subject || "(aus den Unterlagen ableiten)"}
- Kapitel / Thema: ${body.chapter || "(passendes Kernthema wählen)"}
- Schwierigkeit: ${diffLabel}
- Aufgabentyp: ${typeLabel}
- Verwende NUR Methoden und Notation, die zum Kurs passen.
- Formeln als LaTeX zwischen $...$ bzw. $...$.
- RECHENPROBE: Bevor du eine Aussage der Form \"wenn X steigt, dann steigt/sinkt Y\" oder eine Schaltbedingung formulierst, setze zwei Zahlenwerte beiderseits des Umschaltpunkts ein und rechne beide Fälle aus. Beim Spannungsteiler U = U₀·R_unten/(R_oben+R_unten) gilt: steigt R_oben, so SINKT U. Angabe, Rechenweg und Ergebnis müssen dieselbe Richtung haben.
- QUELLEN (PFLICHT): Die Aufgabe und jeder Lösungsschritt stützen sich auf die Unterlagen unten. Gib im Feld "sources" 2 bis 5 Belege an — für die Formeln und Methoden der Musterlösung UND für die Aufgabe, die als Vorbild diente: den Dokumenttitel exakt wie in der Überschrift "-- Titel (Art) --", die Seite laut der letzten Marke [[SEITE n]] vor der Stelle, und ein WÖRTLICHES Zitat (6 bis 25 Wörter, Fließtext, keine Formel) von genau dieser Stelle. Ein Programm prüft jedes Zitat gegen das Dokument: ein erfundenes Zitat wird gestrichen. Erfinde nie eine Seite.
- Liegt in den Unterlagen eine Musterlösung vor, ist sie maßgeblich; weiche nur ab, wenn du den Widerspruch ausdrücklich benennst.
- SCHALTPLÄNE: als \`\`\`circuitikz-Block, mit europäischen Symbolen (DIN/EN) — so, wie ein Professor sie ins Skript setzt. NIE als handgezeichnetes SVG: ein von Hand gesetzter Operationsverstärker steht schief. Beispiel: \`\\begin{circuitikz} \\draw (0,0) to[V=$U_q$] (0,3) to[R=$R_1$, i>^=$I$] (3,3) to[R=$R_2$, v=$U_2$] (3,0) -- (0,0); \\end{circuitikz}\`. Spannungen mit v=, Ströme mit i=, Werte mit Einheit.
- MECHANIK-SKIZZEN (Balken, Querschnitt, Freikörperbild): füge einen \`\`\`svg-Codeblock mit reinem, nativem SVG ein — EXAKT im selben Klausur-Stil wie im Tutor-Chat. KEIN TikZ, KEIN mermaid. Regeln:
  • IMMER \`viewBox\` (z. B. "0 0 480 260"), NIE feste width/height.
  • Nur diese Elemente: svg, g, defs, marker, path, line, polyline, polygon, rect, circle, ellipse, text, tspan. Keine Skripte, keine externen Referenzen.
  • TM-Symbole als Geometrie: Festlager = Dreieck; Loslager = Dreieck + Bodenlinie; Einspannung = schraffierte Wand; Streckenlast = Pfeilreihe unter Decklinie; Einzelkraft = dicke Linie mit marker-end-Pfeilspitze; Moment = Bogen-path mit Pfeil.
  • Farb-Konvention: Kräfte/Lasten Blau #2563EB; Druck Rot #EF4444; Zug Grün #10B981; neutrale Achse/Bemaßung Grau #64748B (Achse gestrichelt \`stroke-dasharray="5 4"\`); Körper/Balken #1e293b.
  • Pfeilspitzen als <marker> in <defs> (\`<path d="M0,0 L10,5 L0,10 z"/>\`), Kraftpfeile stroke-width 3; Bemaßung mit marker-start UND marker-end.
  • Beschriftungen NIE überlappend, mit \`text-anchor\` und ≥16 px Abstand; sauber wie im Lehrbuch.
- TECHNISCHES ZEICHNEN / BAUTEILE: Du darfst als räumliche Hilfe einen \`\`\`3d-json-Block beifügen — NUR JSON, nie Code: eine Liste von Formen {"type": "box"|"cylinder"|"hex"|"cone"|"sphere"|"torus"|"hole", Maße in mm, "position": [x,y,z] = Mittelpunkt, "axis": "x"|"y"|"z"}, z. B. [{"type":"cylinder","radius":20,"height":60,"position":[0,30,0]},{"type":"hole","radius":5,"position":[0,30,0]}].
- Realistische Zahlenwerte mit Einheiten. Rechne die Musterlösung Schritt für Schritt und dimensionsrichtig durch.
${klausurRule}

${
  styleDoc
    ? `STIL DES PROFS (PFLICHT) — unten steht eine STILVORLAGE aus den Unterlagen.
Analysiere sie ZUERST und übernimm genau diesen Stil:
- Notation: dieselben Formelzeichen, Indizes, Einheitenschreibweise, Vorzeichenkonvention.
- Sprache: derselbe Ton und dieselben Aufgabenformulierungen ("Gegeben: … Gesucht: …",
  "Berechnen Sie …", "Skizzieren Sie …" — was die Vorlage tatsächlich benutzt).
- Aufbau: dieselbe Gliederung in Teilaufgaben, dieselbe Art der Punkteangabe je Teilaufgabe.
- Niveau: derselbe Schwierigkeitsgrad und Umfang je Punkt.
Die neue Aufgabe ist eine VARIATION dieser Vorlage: anderes System, andere Zahlen,
anderer Kontext — aber unverkennbar derselbe Prüfer. NIEMALS eine Aufgabe der Vorlage
abschreiben oder nur Zahlen austauschen.`
    : `KEINE ALTKLAUSUR GEFUNDEN — in den Unterlagen liegt weder eine Altklausur noch ein
Übungsblatt. Verwende das Standardformat einer deutschen Hochschulklausur:
Kopf mit Bearbeitungszeit, Hilfsmitteln und Gesamtpunkten; Aufgaben mit Teilaufgaben
a), b), c) und Punkten je Teilaufgabe; "Gegeben: … / Gesucht: …"; Skizze, wo sie hilft.`
}

Die Felder title/points/statement/solution/scale werden strukturiert zurückgegeben. In statement und solution nutzt du Markdown mit LaTeX ganz normal (Backslashes wie \\frac sind erlaubt) und \`\`\`svg-Codeblöcke für Skizzen — die JSON-Kodierung übernimmt das System.`;

  const prompt =
    (styleBlock ? `${styleBlock}\n\n` : "") +
    (rows.length > 0
      ? `KURSUNTERLAGEN:\n${docBlock}\n\nErstelle jetzt die ${modeWord}.`
      : `Es liegen keine Kursunterlagen vor. Erstelle eine sinnvolle ${modeWord} zum Thema "${body.chapter || body.subject || "Technische Mechanik"}".`);

  const exerciseSchema = z.object({
    title: z.string().describe("Kurzer Titel der Aufgabe/Klausur"),
    points: z.number().describe("Gesamtpunktzahl"),
    statement: z
      .string()
      .describe("Die Angabe ohne Lösung, Markdown mit LaTeX ($...$) und ggf. ```svg-Blöcken"),
    solution: z
      .string()
      .describe("Vollständige Musterlösung Schritt für Schritt, Markdown mit LaTeX"),
    scale: z.string().describe("Kurzes Punkte-/Bewertungsschema"),
    sources: z
      .array(z.object({ document: z.string().describe("Dokumenttitel, exakt"), page: z.number().describe("Seite laut [[SEITE n]]; 0 wenn unbekannt"), quote: z.string().describe("Wörtliches Zitat, 6 bis 25 Wörter"), use: z.string().describe("Wofür: z. B. 'Formel in b)' oder 'Vorbild der Aufgabe'") }))
      .describe("2 bis 5 Belege aus den Unterlagen"),
  });

  // Les documents contre lesquels chaque citation est vérifiée : ceux donnés au modèle, pas d'autres.
  const citedDocs = [...rows, ...(styleDoc && !rows.some((d) => d.id === styleDoc.id) ? [styleDoc] : [])].map((d) => ({ id: d.id, title: d.title, pageCount: d.pageCount, textContent: d.textContent }));
  type ExerciseCitation = { documentId: string; title: string; page: number | null; quote: string; use: string };
  /** Seules les citations RETROUVÉES mot pour mot sont gardées, avec la vraie page (celle du document, pas celle annoncée). */
  const verifySources = (sources: { document: string; page: number; quote: string; use: string }[] | undefined): ExerciseCitation[] => {
    const kept: ExerciseCitation[] = [];
    for (const src of (sources ?? []).slice(0, 8)) {
      const quote = String(src.quote ?? "").trim();
      if (quote.length < 12) continue;
      const verdict = verifyCitation({ doc: src.document || null, page: src.page > 0 ? Math.round(src.page) : null, excerpt: quote }, citedDocs);
      if ((verdict.status !== "verified" && verdict.status !== "page_corrected") || !verdict.documentId) continue;
      if (kept.some((k) => k.documentId === verdict.documentId && k.page === verdict.page && k.quote === quote)) continue;
      kept.push({ documentId: verdict.documentId, title: verdict.title ?? src.document, page: verdict.page, quote: quote.slice(0, 300), use: String(src.use ?? "").slice(0, 80) });
    }
    return kept;
  };

  // Generation runs the structured-output path (SDK guarantees valid JSON,
  // removing the class of parse failures caused by LaTeX backslashes) with a
  // free-text + defensive-parse fallback. A full Klausur can take 2-3 minutes,
  // which exceeds proxy idle timeouts on a single blocking request. So we
  // stream the response: emit a heartbeat every few seconds to keep the
  // connection warm, then a final `result` (or `error`) line as NDJSON.
  async function runExercise() {
    try {
      const { object } = await generateObject({
        model: gateway(PRIMARY_MODEL),
        schema: exerciseSchema,
        system,
        prompt,
      });
      return {
        title: String(object.title ?? ""),
        points: Number(object.points ?? 0),
        statement: String(object.statement ?? ""),
        solution: String(object.solution ?? ""),
        scale: String(object.scale ?? ""),
        citations: verifySources(object.sources),
      };
    } catch (objErr) {
      // Fallback: some gateway models occasionally reject strict object mode.
      // Retry as free text and parse defensively (strip fences, slice braces,
      // repair common invalid LaTeX escapes) before giving up.
      console.warn("[exercise] generateObject failed, falling back to text", objErr);
      const { text } = await generateText({
        model: gateway(PRIMARY_MODEL),
        system: `${system}\n\nGib AUSSCHLIESSLICH gültiges JSON zurück (keine Code-Fences, keine Einleitung).`,
        prompt,
      });
      const cleaned = text
        .replace(/^```(?:json)?/gm, "")
        .replace(/```$/gm, "")
        .trim();
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      const raw = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
      const parsed = parseLooseJson(raw) as {
        title?: string;
        points?: number;
        statement?: string;
        solution?: string;
        scale?: string;
      };
      return {
        title: String(parsed.title ?? ""),
        points: Number(parsed.points ?? 0),
        statement: String(parsed.statement ?? ""),
        solution: String(parsed.solution ?? ""),
        scale: String(parsed.scale ?? ""),
        citations: [] as ExerciseCitation[],
      };
    }
  }

  c.header("Content-Type", "application/x-ndjson; charset=utf-8");
  c.header("Cache-Control", "no-cache, no-transform");
  c.header("X-Accel-Buffering", "no");
  return stream(c, async (s) => {
    let done = false;
    const heartbeat = (async () => {
      while (!done) {
        await new Promise((r) => setTimeout(r, 3000));
        if (done) break;
        await s.write(`{"type":"ping"}\n`).catch(() => {});
      }
    })();
    try {
      const { citations, ...result } = await runExercise();
      done = true;
      // Les sources vérifiées sont écrites DANS la solution : elles restent dans l'historique, le PDF et l'examen.
      if (citations.length > 0) {
        result.solution += `\n\n---\n**Quellen (geprüft)**\n${citations.map((ct) => `- ${ct.use ? `${ct.use}: ` : ""}*${ct.title}*${ct.page !== null ? `, S. ${ct.page}` : ""} — „${ct.quote.replace(/\s+/g, " ")}“`).join("\n")}`;
      }
      console.log(`[exercise] ${mode} : ${citations.length} citation(s) vérifiée(s), Stilvorlage ${styleDoc ? styleDoc.kind : "keine"}, ${rows.length} document(s)`);
      // Auto-save every successful generation so it shows up in the history and
      // can be reopened / exported later. The user can delete it afterwards.
      let savedId: string | null = null;
      try {
        savedId = crypto.randomUUID();
        await db.insert(savedExercise).values({
          id: savedId,
          userId: session.user.id,
          semesterId: body.semesterId ?? null,
          mode,
          subject: body.subject ?? "",
          chapter: body.chapter ?? "",
          difficulty: body.difficulty ?? "medium",
          type: body.type ?? "application",
          basedOnId: body.basedOnId ?? null,
          locale,
          title: result.title,
          points: result.points,
          statement: result.statement,
          solution: result.solution,
          scale: result.scale,
        });
      } catch (saveErr) {
        console.error("[exercise] auto-save failed", saveErr);
        savedId = null;
      }
      // styleSource : posé par le SERVEUR (la Stilvorlage a bien été injectée),
      // pas déduit de ce que le modèle affirme. C'est ce qu'affiche le badge.
      const styleSource = styleDoc
        ? { id: styleDoc.id, title: styleDoc.title, kind: styleDoc.kind }
        : null;
      await s.write(
        JSON.stringify({ type: "result", savedId, styleSource, citations, ...result }) + "\n",
      );

      // Push erst NACH dem Schreiben des Ergebnisses und ohne await: der
      // Student soll die Antwort sofort sehen. Tippt er auf die Meldung, ist
      // die Klausur über savedId schon gespeichert und direkt zu öffnen.
      // Eine Störung bei Expo darf eine gelungene Generierung nicht gefährden.
      notifyExerciseReady({
        userId: session.user.id,
        savedId,
        mode,
        subject: body.subject,
        locale,
      });
    } catch (err) {
      done = true;
      console.error("[exercise] generation failed", err);
      await s.write(`{"type":"error"}\n`);
    }
    await heartbeat;
  });
});


// Generate a compact, exam-oriented Formelsammlung grounded in the user's
// course documents. Same streaming NDJSON contract as /api/agent/exercise.
app.post("/api/agent/formulas", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);

  const quota = await consume(session.user.id, "formulas");
  if (!quota.ok) return c.json(quotaError(quota), 402);

  const cap = await withinTokenCap(session.user.id);
  if (!cap.ok) return c.json(tokenCapError(cap.used, cap.cap), 402);

  const body = (await c.req.json()) as {
    subject?: string;
    focus?: string;
    semesterId?: string | null;
    locale?: string;
  };
  // Repli qui NOMME la langue au lieu de basculer en allemand sans le dire.
  const { label: langLabel } = langOf(body.locale);

  // La même règle de visibilité que le chat : mes documents, plus ceux que ma
  // promotion a partagés dans les cours que je suis. Sans cette ligne, un
  // étudiant qui a rejoint un cours sans rien déposer ne pourrait générer
  // aucun exercice — exactement la personne qu'il faut servir en premier.
  const lisibleFo = visibleDocuments(
    session.user.id,
    await myCourseIds(session.user.id),
  );

  let rows;
  if (body.semesterId) {
    rows = await db
      .select()
      .from(document)
      .where(
        and(
          eq(document.semesterId, body.semesterId),
          eq(document.userId, session.user.id),
        ),
      );
  } else {
    rows = await db.select().from(document).where(lisibleFo);
  }

  const { sources: fSources } = selectRelevantContext(
    rows.map((d) => ({ title: d.title, kind: d.kind, content: d.textContent })),
    [body.subject, body.focus].filter(Boolean).join(" "),
    MAX_CONTEXT_CHARS,
  );
  const docBlock = fSources
    .map((d) => `-- ${d.title} (${d.kind}) --\n${d.content}`)
    .join("\n\n");

  // ── Stilvorlage : la Formelsammlung DU PROF, si l'étudiant l'a déposée ──
  // Même principe que pour les exercices (Altklausur) : le serveur choisit
  // lui-même le document — garanti, instantané — au lieu de laisser le modèle
  // décider s'il appelle un outil de recherche. Une Formelsammlung ou un
  // Formelblatt du Lehrender fixe la notation, les noms de symboles, les
  // unités et l'ordre des chapitres.
  const FORMEL_RE = /formel(sammlung|blatt|zettel|übersicht)|formulary|formula sheet|formulaire/i;
  const formelDoc =
    rows
      .filter((d) => FORMEL_RE.test(d.title) || FORMEL_RE.test(d.textContent.slice(0, 400)))
      .sort((a, b) => b.textContent.length - a.textContent.length)[0] ?? null;
  const formelStyle = formelDoc
    ? `\n\nSTILVORLAGE — Formelsammlung des Lehrenden: "${formelDoc.title}". Übernimm daraus EXAKT: Symbolnamen und Indizes, Schreibweise der Einheiten, Vorzeichenkonventionen, Kapitelreihenfolge und Anordnung. Ergänze nur, was dort fehlt.\n${wellFormed(formelDoc.textContent.slice(0, 6000))}`
    : "";

  const system = `Du bist TRED, ein Professor für Ingenieurwissenschaften. Erstelle eine kompakte, klausurtaugliche FORMELSAMMLUNG auf Basis der bereitgestellten Kursunterlagen.

Sprache der Ausgabe: ${langLabel}. Deutsche Fachbegriffe bleiben immer auf Deutsch.

ANFORDERUNGEN:
- Fach: ${body.subject || "(aus den Unterlagen ableiten)"}
- Schwerpunkt: ${body.focus || "(alle Kernthemen der Unterlagen)"}
- Gliedere nach Kapiteln (## Überschriften) in der Reihenfolge des Kurses.
- Jede Formel als LaTeX-Display ($$...$$), darunter eine Zeile pro Symbol: Symbol – Bedeutung – Einheit.
- Nimm NUR Formeln auf, die im Kurs vorkommen bzw. klausurrelevant sind. Notation exakt wie im Kurs.
- Deutsche Konventionen wie in deutschen Hochschulskripten: Dezimalkomma (2,5 statt 2.5),
  SI-Einheiten mit schmalem Abstand (12\\,\\mathrm{V}), Einheiten aufrecht (\\mathrm{}),
  Größen kursiv, Indizes wie im Kurs (z. B. $F_\\mathrm{A}$, $M_\\mathrm{b}$, $U_\\mathrm{q}$).
- Kurze Hinweise (Gültigkeitsbereich, Sonderfälle) nur wo nötig, maximal eine Zeile.
- KEINE Herleitungen, KEINE Beispiele — nur die Essenz zum Nachschlagen.${formelStyle}`;

  const prompt =
    rows.length > 0
      ? `KURSUNTERLAGEN:\n${docBlock}\n\nErstelle jetzt die Formelsammlung.`
      : `Es liegen keine Kursunterlagen vor. Erstelle eine sinnvolle Formelsammlung zum Thema "${body.focus || body.subject || "Technische Mechanik"}".`;

  const formulasSchema = z.object({
    title: z.string().describe("Kurzer Titel, z. B. 'Formelsammlung Technische Mechanik'"),
    content: z
      .string()
      .describe("Die komplette Formelsammlung als Markdown mit LaTeX ($$...$$), gegliedert mit ##-Kapiteln"),
  });

  async function runFormulas() {
    try {
      const { object } = await generateObject({
        model: gateway(PRIMARY_MODEL),
        schema: formulasSchema,
        system,
        prompt,
      });
      return { title: String(object.title ?? ""), content: String(object.content ?? "") };
    } catch (objErr) {
      console.warn("[formulas] generateObject failed, falling back to text", objErr);
      const { text } = await generateText({
        model: gateway(PRIMARY_MODEL),
        system:
          system +
          `\n\nAntworte AUSSCHLIESSLICH mit einem JSON-Objekt {"title": string, "content": string} ohne Markdown-Zäune.`,
        prompt,
      });
      const parsed = parseLooseJson(text) as { title?: string; content?: string };
      return { title: String(parsed.title ?? ""), content: String(parsed.content ?? "") };
    }
  }

  return stream(c, async (s) => {
    let done = false;
    const heartbeat = (async () => {
      while (!done) {
        await new Promise((r) => setTimeout(r, 5000));
        if (!done) await s.write(`{"type":"heartbeat"}\n`);
      }
    })();
    try {
      const result = await runFormulas();
      done = true;
      await s.write(JSON.stringify({ type: "result", ...result }) + "\n");
    } catch (err) {
      done = true;
      console.error("[formulas] generation failed", err);
      await s.write(`{"type":"error"}\n`);
    }
    await heartbeat;
  });
});


// Generate a Studyflix-style animated explainer ("video") for a topic, grounded
// in the student's own course documents. We return a scene script; the client
// animates it and narrates via the device's speech synthesis — no video
// encoding, no per-second model cost, and formulas stay mathematically exact.
app.post("/api/agent/video", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);

  // Même limite par compte que /api/video/generate : 5 vidéos par jour.
  const limited = await userRateLimit(c, session.user.id, USER_LIMITS.video());
  if (limited) return limited;

  const quota = await consume(session.user.id, "video");
  if (!quota.ok) return c.json(quotaError(quota), 402);

  const cap = await withinTokenCap(session.user.id);
  if (!cap.ok) return c.json(tokenCapError(cap.used, cap.cap), 402);

  const body = (await c.req.json()) as {
    topic?: string;
    docId?: string | null;
    semesterId?: string | null;
    locale?: string;
  };
  // Repli qui NOMME la langue au lieu de basculer en allemand sans le dire.
  const { label: langLabel } = langOf(body.locale);
  const topic = (body.topic ?? "").slice(0, 4000);

  // La même règle de visibilité que le chat : mes documents, plus ceux que ma
  // promotion a partagés dans les cours que je suis. Sans cette ligne, un
  // étudiant qui a rejoint un cours sans rien déposer ne pourrait générer
  // aucun exercice — exactement la personne qu'il faut servir en premier.
  const lisibleVi = visibleDocuments(
    session.user.id,
    await myCourseIds(session.user.id),
  );

  let rows;
  if (body.docId) {
    rows = await db
      .select()
      .from(document)
      .where(and(eq(document.id, body.docId), lisibleVi));
  } else if (body.semesterId) {
    rows = await db
      .select()
      .from(document)
      .where(
        and(
          eq(document.semesterId, body.semesterId),
          eq(document.userId, session.user.id),
        ),
      );
  } else {
    rows = await db.select().from(document).where(lisibleVi);
  }

  const { sources: vSources } = selectRelevantContext(
    rows.map((d) => ({ title: d.title, kind: d.kind, content: d.textContent })),
    topic,
    MAX_CONTEXT_CHARS,
  );
  const docBlock = vSources
    .map((d) => `-- ${d.title} (${d.kind}) --\n${d.content}`)
    .join("\n\n");

  const system = `Du bist TRED, Professor für Ingenieurwissenschaften. Du schreibst das Drehbuch für ein kurzes Erklärvideo (Studyflix-Stil): 5 bis 7 Szenen, die ein Thema vom Alltagsbild bis zur Formel aufbauen.

Sprache der Ausgabe: ${langLabel}. Deutsche Fachbegriffe bleiben immer auf Deutsch.

REGELN JE SZENE:
- "heading": 2–5 Wörter, wie ein Foliertitel.
- "narration": 2–4 gesprochene Sätze, natürliche Sprechsprache OHNE Formelzeichen, OHNE LaTeX, OHNE Sonderzeichen (wird laut vorgelesen: schreibe "Sigma gleich M mal z durch I" statt Symbolen).
- "bullets": 0–3 sehr kurze Stichpunkte (max. 8 Wörter), das was auf der Folie steht.
- "formula": optional, EINE zentrale Formel in reinem LaTeX ohne Dollarzeichen (z. B. "\\sigma_{max} = \\frac{M_{max}}{I_y} \\cdot z_{max}").
- "svg": optional, eine Skizze als reines natives SVG im Klausur-Stil. IMMER viewBox (z. B. "0 0 480 240"), nie feste width/height. Nur svg, g, defs, marker, path, line, polyline, polygon, rect, circle, ellipse, text, tspan. Kräfte/Lasten Blau #2563EB, Druck Rot #EF4444, Zug Grün #10B981, Bemaßung Grau #64748B, Körper #1e293b. Pfeilspitzen als <marker> in <defs>. Beschriftungen nie überlappend.
- "seconds": geschätzte Dauer 8–20.

DIDAKTIK: Szene 1 = Alltagsbild/Motivation. Mitte = Aufbau Schritt für Schritt mit Skizze. Vorletzte Szene = die Formel und ihre Bedeutung. Letzte Szene = Merksatz für die Klausur.
Bleibe strikt bei der Notation der Kursunterlagen.`;

  const prompt =
    rows.length > 0
      ? `KURSUNTERLAGEN:\n${docBlock}\n\nTHEMA (aus dem Tutor-Chat):\n${topic}\n\nSchreibe jetzt das Drehbuch.`
      : `THEMA:\n${topic || "Technische Mechanik: Biegung"}\n\nSchreibe jetzt das Drehbuch.`;

  const videoSchema = z.object({
    title: z.string().describe("Kurzer Videotitel"),
    scenes: z
      .array(
        z.object({
          heading: z.string(),
          narration: z.string(),
          bullets: z.array(z.string()),
          formula: z.string(),
          svg: z.string(),
          seconds: z.number(),
        }),
      )
      .describe("5 bis 7 Szenen. formula und svg dürfen leere Strings sein."),
  });

  type Scene = {
    heading: string;
    narration: string;
    bullets: string[];
    formula: string;
    svg: string;
    seconds: number;
  };

  function normalize(raw: unknown): { title: string; scenes: Scene[] } {
    const obj = (raw ?? {}) as { title?: unknown; scenes?: unknown };
    const list = Array.isArray(obj.scenes) ? obj.scenes : [];
    const scenes: Scene[] = list.map((item) => {
      const sc = (item ?? {}) as Record<string, unknown>;
      const secs = Number(sc.seconds);
      return {
        heading: String(sc.heading ?? ""),
        narration: String(sc.narration ?? ""),
        bullets: Array.isArray(sc.bullets) ? sc.bullets.map((b) => String(b)) : [],
        formula: String(sc.formula ?? ""),
        svg: String(sc.svg ?? ""),
        seconds: Number.isFinite(secs) && secs > 0 ? Math.min(secs, 40) : 12,
      };
    });
    return { title: String(obj.title ?? ""), scenes };
  }

  async function runVideo() {
    try {
      const { object } = await generateObject({
        model: gateway(PRIMARY_MODEL),
        schema: videoSchema,
        system,
        prompt,
      });
      return normalize(object);
    } catch (objErr) {
      console.warn("[video] generateObject failed, falling back to text", objErr);
      const { text } = await generateText({
        model: gateway(PRIMARY_MODEL),
        system:
          system +
          `\n\nAntworte AUSSCHLIESSLICH mit einem JSON-Objekt {"title": string, "scenes": [{"heading": string, "narration": string, "bullets": string[], "formula": string, "svg": string, "seconds": number}]} ohne Markdown-Zäune.`,
        prompt,
      });
      return normalize(parseLooseJson(text));
    }
  }

  return stream(c, async (s) => {
    let done = false;
    const heartbeat = (async () => {
      while (!done) {
        await new Promise((r) => setTimeout(r, 5000));
        if (!done) await s.write(`{"type":"heartbeat"}\n`);
      }
    })();
    try {
      const result = await runVideo();
      if (result.scenes.length === 0) throw new Error("empty_script");
      done = true;
      await s.write(JSON.stringify({ type: "result", ...result }) + "\n");
    } catch (err) {
      done = true;
      console.error("[video] generation failed", err);
      await s.write(`{"type":"error"}\n`);
    }
    await heartbeat;
  });
});

// Parse model JSON that may contain invalid LaTeX escape sequences. First try
// strict JSON.parse; if that throws, escape any backslash that isn't part of a
// valid JSON escape (\" \\ \/ \b \f \n \r \t \uXXXX) so LaTeX like \frac
// survives, then parse again.
function parseLooseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    const repaired = raw.replace(/\\(?!["\\/bfnrtu])/g, "\\\\");
    return JSON.parse(repaired);
  }
}

const youtubeSearchBody = z.object({
  topic: z.string().max(20_000).optional(),
  question: z.string().max(5_000).optional(),
  locale: z.string().max(10).optional(),
});

// Passende Erklärvideos auf YouTube suchen (Studyflix, simpleclub, Uni-Kanäle …).
// Ergänzung zum generierten Erklärvideo: manchmal will man einfach ein echtes
// Video zum Thema sehen. Der API-Key bleibt serverseitig, Ergebnisse werden
// zwischengespeichert (siehe ./lib/youtube).
app.post("/api/youtube/search", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);

  const parsed = youtubeSearchBody.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "invalid body" }, 400);
  const body = parsed.data;

  if (!youtubeConfigured()) return c.json({ error: "not_configured" }, 503);

  // Der Name des Studenten wird übergeben, damit die Anrede des Tutors
  // ("Perfekt Rached, …") nie in der Suchanfrage landet.
  const topic = String(body.topic ?? "").slice(0, 8000);
  const question = String(body.question ?? "").slice(0, 1000);
  const locale = String(body.locale ?? "de");
  const studentName = realName(session.user.name, session.user.email);
  // Kontextbewusst: ein kleines Modell formuliert die Suchanfrage aus der
  // letzten Antwort ("Kirchhoffsche Maschenregel Beispiel" statt
  // "Kirchhoff"). Fällt es aus, greift die Heuristik in lib/youtube.ts.
  const preset = await writeVideoQuery(topic, question, locale, studentName);
  const result = await searchYoutube(topic, locale, question, studentName, preset);

  if (!result.ok) {
    const status = result.code === "not_configured" ? 503 : result.code === "quota" ? 429 : 502;
    return c.json({ error: result.code }, status);
  }

  return c.json({ query: result.query, hits: result.hits, cached: result.cached });
});

// « Prüfe mein Verständnis » : 2 QCM sur les 3 derniers messages du chat.
// Pas de quota de crédits (c'est un contrôle de quelques secondes), mais le
// plafond de jetons du forfait s'applique, et 30 quiz par heure au plus.
const quizCalls = new Map<string, number[]>();
app.post("/api/agent/quiz", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
  if (!process.env.ANTHROPIC_API_KEY) return c.json({ error: "not_configured" }, 503);

  const uid = session.user.id;
  const now = Date.now();
  const recent = (quizCalls.get(uid) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  if (recent.length >= 30) return c.json({ error: "rate_limited" }, 429);
  quizCalls.set(uid, [...recent, now]);

  const cap = await withinTokenCap(uid);
  if (!cap.ok) return c.json(tokenCapError(cap.used, cap.cap), 402);

  const parsed = quizRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "invalid body" }, 400);
  const { label: langLabel } = langOf(parsed.data.locale);

  try {
    const { object, usage } = await generateObject({
      model: gateway(PRIMARY_MODEL),
      schema: quizModelSchema,
      system: quizSystemPrompt(langLabel),
      prompt: `GESPRÄCHSAUSSCHNITT:\n\n${quizContext(parsed.data.messages)}`,
      abortSignal: AbortSignal.timeout(45_000),
    });
    void addOutputTokens(uid, usage?.outputTokens ?? 0);
    const questions = finalizeQuiz(object);
    if (questions.length === 0) return c.json({ error: "failed" }, 502);
    return c.json({ questions });
  } catch (err) {
    console.error("[quiz] generation failed", (err as Error).message);
    return c.json({ error: "failed" }, 502);
  }
});

// « Fall-Check » : un défi tiré d'UN document de l'étudiant (lib/doc-challenge.ts).
// Le document est cherché par son identifiant ET par le compte : celui d'un
// autre ne revient pas du tout. Mêmes garde-fous que le quiz ; 20 parties par
// heure au plus. Une question ne sort que si sa preuve est dans le document.
const challengeCalls = new Map<string, number[]>();
/**
 * Génère une partie de Fall-Check à partir d'un document du compte (lib/doc-challenge.ts).
 * Partagé par /api/agent/doc-challenge et l'Arcade (/api/arcade/start).
 */
async function buildChallenge(uid: string, raw: unknown): Promise<{ status: 200; data: { documentId: string; title: string; questions: ChallengeQuestion[]; mode: ChallengeMode } } | { status: 400 | 402 | 404 | 422 | 429 | 502 | 503; data: Record<string, unknown> }> {
  if (!process.env.ANTHROPIC_API_KEY) return { status: 503, data: { error: "not_configured" } };
  const parsed = challengeRequestSchema.safeParse(raw);
  if (!parsed.success) return { status: 400, data: { error: "invalid body" } };

  const [doc] = await db
    .select({ id: document.id, title: document.title, kind: document.kind, textContent: document.textContent })
    .from(document)
    .where(and(eq(document.id, parsed.data.documentId), eq(document.userId, uid)))
    .limit(1);
  if (!doc) return { status: 404, data: { error: "not_found" } };
  if (doc.textContent.trim().length < 400) return { status: 422, data: { error: "too_short" } };

  const now = Date.now();
  const recent = (challengeCalls.get(uid) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  if (recent.length >= 20) return { status: 429, data: { error: "rate_limited" } };
  challengeCalls.set(uid, [...recent, now]);

  const cap = await withinTokenCap(uid);
  if (!cap.ok) return { status: 402, data: tokenCapError(cap.used, cap.cap) as Record<string, unknown> };
  const { label: langLabel } = langOf(parsed.data.locale);

  try {
    const { object, usage } = await generateObject({
      model: gateway(PRIMARY_MODEL),
      schema: challengeModelSchema,
      system: challengeSystemPrompt(parsed.data.mode, langLabel),
      prompt: challengePrompt(doc, excerptFor(doc.textContent)),
      abortSignal: AbortSignal.timeout(60_000),
    });
    void addOutputTokens(uid, usage?.outputTokens ?? 0);
    // La preuve est cherchée dans le document ENTIER, pas dans le seul extrait envoyé.
    const questions = groundChallenge(object, doc.textContent);
    console.log(`[doc-challenge] mode=${parsed.data.mode} proposed=${object.faelle.length} grounded=${questions.length}`);
    if (questions.length === 0) return { status: 422, data: { error: "no_grounded_question" } };
    return { status: 200, data: { documentId: doc.id, title: doc.title, questions, mode: parsed.data.mode } };
  } catch (err) {
    console.error("[doc-challenge] generation failed", (err as Error).message);
    return { status: 502, data: { error: "failed" } };
  }
}

app.post("/api/agent/doc-challenge", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
  const res = await buildChallenge(session.user.id, await c.req.json().catch(() => null));
  if (res.status !== 200) return c.json(res.data, res.status);
  const { documentId, title, questions } = res.data;
  return c.json({ documentId, title, questions });
});

registerArcadeRoutes(app, { buildChallenge });
// Les modèles livrés ont leurs scènes ; le catalogue liste seulement les .glb DÉPOSÉS en plus.
registerExplorerRoutes(app, new Set(["engineering/turbofan", "medicine/heart"]));
// Le Labo : simulations 3D vérifiées, construites à partir d'un document (simulate/routes.ts).
registerSimulateRoutes(app);
registerEmailRoutes(app);

// ── « Panik-Modus » : la feuille de secours de la veille d'examen ──────────
// Trois notions et trois formules tirées d'UN document du compte, par le
// modèle rapide ; chacune prouvée par une phrase retrouvée mot pour mot dans
// le document (lib/panic.ts). Trois feuilles par jour et par compte.
app.post("/api/agent/panic", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
  if (!process.env.ANTHROPIC_API_KEY) return c.json({ error: "not_configured" }, 503);

  const body = await readJsonObject(c.req.raw);
  const parsed = panicRequestSchema.safeParse(body.ok ? body.body : null);
  if (!parsed.success) return c.json({ error: "invalid body" }, 400);

  const uid = session.user.id;
  const [doc] = await db
    .select({ id: document.id, title: document.title, kind: document.kind, textContent: document.textContent })
    .from(document)
    .where(and(eq(document.id, parsed.data.documentId), eq(document.userId, uid)))
    .limit(1);
  if (!doc) return c.json({ error: "not_found" }, 404);
  if (doc.textContent.trim().length < 400) return c.json({ error: "too_short" }, 422);

  // Compté seulement pour une demande recevable : un document introuvable ne coûte pas une feuille.
  const limited = await userRateLimit(c, uid, USER_LIMITS.panic());
  if (limited) return limited;
  const cap = await withinTokenCap(uid);
  if (!cap.ok) return c.json(tokenCapError(cap.used, cap.cap), 402);
  const { label: langLabel } = langOf(parsed.data.locale);

  try {
    const { object, usage } = await generateObject({
      model: gateway(FAST_MODEL),
      schema: panicModelSchema,
      system: panicSystemPrompt(langLabel),
      prompt: panicPrompt(doc, excerptFor(doc.textContent, PANIC_EXCERPT_CHARS)),
      abortSignal: AbortSignal.timeout(45_000),
    });
    void addOutputTokens(uid, usage?.outputTokens ?? 0);
    // La preuve est cherchée dans le document ENTIER, pas dans le seul extrait envoyé.
    const sheet = groundCheatSheet(object, doc.textContent);
    console.log(`[panik] proposé=${object.konzepte.length}+${object.formeln.length} prouvé=${sheet.concepts.length}+${sheet.formulas.length}`);
    if (sheet.concepts.length + sheet.formulas.length === 0) return c.json({ error: "nothing_grounded" }, 422);
    return c.json({ documentId: doc.id, title: doc.title, ...sheet });
  } catch (err) {
    console.error("[panik] génération en échec", err instanceof Error ? err.name : "erreur");
    return c.json({ error: "failed" }, 502);
  }
});

// Compile a ```tikz block into an SVG. The tutor emits TikZ for exam-style
// statics schemas (beams, supports, distributed loads, dimensions) that
// mermaid/chart cannot draw. Result is cached by content hash server-side.
app.post("/api/tikz/render", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);

  let body: { code?: string };
  try {
    body = (await c.req.json()) as { code?: string };
  } catch {
    return c.json({ error: "invalid body" }, 400);
  }
  const result = await renderTikz(String(body.code ?? ""));
  if ("error" in result) {
    // Sans cette ligne, un schéma qui ne compile pas ne laisse AUCUNE trace
    // côté serveur : l'erreur LaTeX partait au navigateur et s'arrêtait là.
    const code = String(body.code ?? "");
    const env = code.match(/\\begin\{(\w+)\}/)?.[1] ?? "?";
    console.warn(
      `[tikz] échec (${env}, ${code.length} car.) : ${result.error.replace(/\s+/g, " ").slice(0, 300)}`,
    );
    return c.json({ error: result.error }, 422);
  }
  return c.json({ svg: result.svg });
});

// Server-side PDF upload + extraction. The client posts the raw PDF (multipart)
// and the server extracts text with unpdf — and vision-transcribes scanned
// PDFs — so uploads work on every device, including mobile Safari.
const MAX_CHARS = 400_000;
const KINDS = new Set(["vorlesung", "uebung", "klausur", "other"]);

app.post("/api/documents/upload", async (c) => {
  const session = await requestSession(c.req.raw);
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);

  // 50 Mo au plus. Refusé sur la taille annoncée, avant de lire le corps.
  if (declaredTooLarge(c.req.header("content-length"))) {
    return c.json({ error: "file_too_large", maxBytes: MAX_UPLOAD_BYTES }, 413);
  }

  // Dokumente sind nach Gesamtzahl begrenzt, nicht pro Monat: jedes Dokument
  // wird bei jeder Frage als Kontext mitgeschickt und treibt so dauerhaft die
  // Kosten. La vérification part tout de suite et se lit pendant que le
  // fichier arrive : deux lectures en base qui ne font plus attendre l'envoi.
  const quotaCheck = canAddDocument(session.user.id);
  quotaCheck.catch(() => {}); // relue plus bas ; pas de rejet « non géré » si le formulaire échoue avant

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: "invalid form data" }, 400);
  }

  // Geprüft VOR der Textextraktion und VOR dem Objektspeicher.
  const docQuota = await quotaCheck;
  if (!docQuota.ok) return c.json(quotaError(docQuota), 402);

  const file = form.get("file");
  if (!(file instanceof File)) return c.json({ error: "file required" }, 400);

  // Endung prüfen, bevor irgendetwas gelesen wird — eine .exe soll gar nicht
  // erst im Speicher landen.
  if (!isSupported(file.name)) {
    return c.json({ error: "unsupported_format" }, 415);
  }
  const ext = fileExtension(file.name);

  const rawTitle = String(form.get("title") ?? file.name)
    .replace(/\.[a-z0-9]{1,5}$/i, "")
    .slice(0, 300)
    .trim();
  const title = rawTitle || "Dokument";
  const kindInput = String(form.get("kind") ?? "other");
  const kind = KINDS.has(kindInput) ? kindInput : "other";
  const semesterIdInput = form.get("semesterId");
  const semesterIdAnnounced =
    typeof semesterIdInput === "string" && semesterIdInput.trim()
      ? semesterIdInput.trim()
      : null;

  // Le Fach, s'il est choisi au moment du dépôt. Il ne l'est jamais quand on
  // téléverse en lot depuis le bureau, d'où le repli sur null plutôt qu'une
  // erreur : un document non classé reste un document déposé.
  const subjectIdInput = form.get("subjectId");
  const subjectIdAnnounced =
    typeof subjectIdInput === "string" && subjectIdInput.trim()
      ? subjectIdInput.trim()
      : null;
  // Le contexte choisi en haut du Hörsaal, recoupé avec ce que le compte
  // possède : module d'un autre compte → importé sans module ; le semestre du
  // module fait foi (lib/import-scope.ts).
  const { semesterId, subjectId } = await ownedImportScope(db, session.user.id, { semesterId: semesterIdAnnounced, subjectId: subjectIdAnnounced });

  if (file.size > MAX_UPLOAD_BYTES) {
    return c.json({ error: "file_too_large", maxBytes: MAX_UPLOAD_BYTES }, 413);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength === 0) return c.json({ error: "empty file" }, 400);

  // Le type RÉEL, lu dans les octets : l'extension et le type MIME annoncés
  // viennent du client. Un exécutable renommé « cours.pdf » s'arrête ici.
  if (!contentMatchesExtension(ext, bytes)) {
    return c.json({ error: "unsupported_format", detail: "content_mismatch" }, 415);
  }

  // ── Chemin asynchrone (REDIS_URL + stockage objet + un worker vivant) ────
  // L'original part dans le stockage, un travail « import-pdf » dans la file,
  // et on répond tout de suite : le worker (src/worker.ts) fait l'extraction,
  // le navigateur suit GET /api/jobs/:jobId. Si le stockage ou Redis ne
  // répondent pas, on retombe sur l'extraction dans la requête, plus bas :
  // plus lente, mais l'étudiant récupère son document.
  //
  // Par COMPTE : 10 imports par heure. Compté ici, après les contrôles : un
  // fichier refusé ne consomme pas la limite de l'étudiant. Sur le chemin
  // asynchrone, le compteur et l'envoi au stockage partent ENSEMBLE (deux
  // attentes réseau en une) ; un envoi fait pour une requête finalement
  // refusée est retiré du stockage.
  if (queueReady()) {
    const documentId = crypto.randomUUID();
    const fileKey = `documents/${session.user.id}/${documentId}.${ext}`;
    const jobId = newImportJobId();
    const [limited, stored] = await Promise.all([
      userRateLimit(c, session.user.id, USER_LIMITS.import()),
      s3.send(new PutObjectCommand({ Bucket: S3_BUCKET, Key: fileKey, Body: bytes, ContentType: storageMime(ext) })).then(
        () => true,
        (err: unknown) => {
          console.error("[upload] stockage indisponible, extraction dans la requête", (err as Error).message?.slice(0, 200));
          return false;
        },
      ),
    ]);
    if (limited) {
      if (stored) void discardImportFile(fileKey);
      return limited;
    }
    if (stored) {
      try {
        await importQueue().add(
          "import-pdf",
          {
            userId: session.user.id,
            documentId,
            fileKey,
            filename: file.name.slice(0, 300),
            title,
            kind: kind as "vorlesung" | "uebung" | "klausur" | "other",
            semesterId,
            subjectId,
          },
          { jobId },
        );
        return c.json({ jobId, status: "pending" }, 202);
      } catch (err) {
        console.error("[upload] file indisponible, extraction dans la requête", (err as Error).message?.slice(0, 200));
      }
    }
  } else {
    const limited = await userRateLimit(c, session.user.id, USER_LIMITS.import());
    if (limited) return limited;
  }

  let extracted;
  try {
    // Hors du fil principal. Le rendu d'une page scannée en image gèle le fil
    // par blocs de plus de deux secondes — mesuré — et pendant ce temps le
    // serveur ne répond à personne d'autre. Le worker le fait ailleurs ; si
    // rien ne peut le démarrer, la file retombe sur l'extraction directe.
    extracted = await extractInBackground(bytes, file.name);
  } catch (err) {
    // Une erreur revenue du worker n'est plus une instance de la classe : elle
    // a traversé une frontière de fil. Son `name` a été conservé pour ça.
    if (
      err instanceof UnsupportedFormatError ||
      (err instanceof Error && err.name === "UnsupportedFormatError")
    ) {
      return c.json({ error: "unsupported_format" }, 415);
    }
    // Scan que ni Mathpix ni la vision n'ont pu lire : message clair côté client.
    if (err instanceof Error && err.name === "ScannedPdfUnreadableError") {
      console.warn("[upload] scan illisible (couche texte, Mathpix et vision)");
      return c.json({ error: "scan_unreadable" }, 422);
    }
    // Protégé par mot de passe, ou abîmé : un message qui dit quoi faire.
    const refusal = extractionRefusal(err);
    if (refusal) return c.json({ error: refusal }, 422);
    console.error("[upload] extraction failed", err);
    captureServerError(err, { feature: "pdf_parsing", userId: session.user.id, action: "POST /api/documents/upload", tags: { stage: "extraction" } });
    const detail = err instanceof Error ? err.message : String(err);
    return c.json({ error: "extraction_failed", detail: detail.slice(0, 300) }, 422);
  }

  const text = extracted.text.slice(0, MAX_CHARS);
  if (text.replace(/\[\[SEITE \d+\]\]/g, "").trim().length < 40) {
    return c.json({ error: "no_text" }, 422);
  }

  const id = crypto.randomUUID();

  // Originaldatei im Objektspeicher behalten, damit der Student die exakte
  // Quelle nachlesen kann (nicht nur den extrahierten Text). Die Endung steht
  // im Schlüssel — der Viewer erkennt daran, ob er die Datei anzeigen kann.
  // Best effort: schlägt der Speicher fehl, wird das Dokument trotzdem
  // gesichert, dann fehlt nur die Originalansicht.
  let fileKey: string | null = null;
  try {
    const key = `documents/${session.user.id}/${id}.${ext}`;
    await s3.send(
      new PutObjectCommand({
        Bucket: S3_BUCKET,
        Key: key,
        Body: bytes,
        ContentType: storageMime(ext),
      }),
    );
    fileKey = key;
  } catch (err) {
    console.error("[upload] file storage failed", err);
  }

  // Trois essais si la base refuse l'écriture (lib/db-retry.ts) ; l'identifiant
  // est fixé plus haut, donc un essai rejoué n'écrit jamais deux documents.
  await withDbRetry(() =>
    db
      .insert(document)
      .values({
        id,
        userId: session.user.id,
        semesterId,
        subjectId,
        title,
        kind: kind as "vorlesung" | "uebung" | "klausur" | "other",
        textContent: text,
        fileKey,
        pageCount: extracted.pageCount,
        charCount: text.length,
      })
      .onConflictDoNothing(),
  );

  return c.json({ id, pageCount: extracted.pageCount, ocr: extracted.ocr });
});

// ── Import par lot ─────────────────────────────────────────────────────────
// Plusieurs fichiers en un envoi (champ `files`, répété ; `kinds` dans le même
// ordre ; `semesterId` / `subjectId` pour tout le lot). Chaque fichier devient
// un travail DISTINCT de la file, avec son `documentId` : un fichier refusé
// n'empêche pas les autres (lib/import-batch.ts). La réponse part aussitôt,
// 202 { results: [{ name, jobId, documentId, error }], jobIds }, et le
// navigateur suit chaque travail par GET /api/jobs/:jobId.
//
// Cette route n'existe QUE sur le chemin asynchrone : extraire cinq documents
// dans la requête la ferait durer plusieurs minutes. Sans file, elle répond
// 503 `queue_unavailable` avant de lire le corps, et le navigateur dépose les
// fichiers un par un par /api/documents/upload.
app.post("/api/documents/upload-batch", async (c) => {
  const session = await requestSession(c.req.raw);
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
  const userId = session.user.id;

  if (!queueReady()) return c.json({ error: "queue_unavailable" }, 503);

  // 100 Mo pour le lot. Refusé sur la taille annoncée, avant de lire le corps.
  if (declaredBatchTooLarge(c.req.header("content-length"))) {
    return c.json({ error: "batch_too_large", maxBytes: BATCH_MAX_BYTES, maxFiles: BATCH_MAX_FILES }, 413);
  }

  // Même règle que l'import d'un fichier : la limite de documents du tarif se
  // lit pendant que les fichiers arrivent, et se revérifie dans le worker pour
  // chaque document (cinq fichiers déposés d'un coup passent tous ce contrôle).
  const quotaCheck = canAddDocument(userId);
  quotaCheck.catch(() => {});

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: "invalid form data" }, 400);
  }

  const docQuota = await quotaCheck;
  if (!docQuota.ok) return c.json(quotaError(docQuota), 402);

  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  const refusal = checkBatch(files);
  if (refusal) {
    return c.json({ error: refusal, maxBytes: BATCH_MAX_BYTES, maxFiles: BATCH_MAX_FILES }, refusal === "batch_too_large" ? 413 : 400);
  }
  const kinds = form.getAll("kinds");
  const field = (name: string) => {
    const v = form.get(name);
    return typeof v === "string" && v.trim() ? v.trim() : null;
  };

  const results = await runBatch(
    userId,
    files.map((file, i) => ({ name: file.name, size: file.size, kind: kinds[i], bytes: async () => new Uint8Array(await file.arrayBuffer()) })),
    // Même contrôle que pour un fichier seul : le module doit être à ce compte.
    await ownedImportScope(db, userId, { semesterId: field("semesterId"), subjectId: field("subjectId") }),
    {
      isSupported,
      extension: fileExtension,
      // Par COMPTE : chaque fichier accepté compte pour un import (10 par heure).
      allow: async () => !(await userRateBump(userId, USER_LIMITS.import())).limited,
      store: async (fileKey, bytes, ext) => {
        await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET, Key: fileKey, Body: bytes, ContentType: storageMime(ext) }));
      },
      enqueue: async (job, jobId) => {
        await importQueue().add("import-pdf", job, { jobId });
      },
      discard: discardImportFile,
      newDocumentId: () => crypto.randomUUID(),
      newJobId: newImportJobId,
    },
  );

  return c.json({ results, jobIds: results.flatMap((r) => (r.jobId ? [r.jobId] : [])) }, 202);
});

// ── L'original d'un document, pour son propriétaire ───────────────────────
// Le lecteur PDF de l'app lit le fichier ICI, sur notre origine : la session
// décide, et pour qui n'est pas le propriétaire le document n'existe pas (404,
// comme un identifiant inventé). Voir lib/document-stream.ts ; la lecture dans
// le stockage (R2) est dans lib/document-storage.ts, testée contre un R2
// simulé (tests/document-stream-r2.test.ts).
app.get("/api/documents/:id/stream", async (c) => {
  const session = await requestSession(c.req.raw);
  return streamDocument(
    { userId: session?.user.id ?? null, documentId: c.req.param("id"), range: c.req.header("range") },
    {
      findOwned: (documentId, userId) => ownedDocumentFile(db, documentId, userId),
      getObject: storedObjectReader(s3, S3_BUCKET),
      mime: storageMime,
    },
  );
});

// ── Citations du tuteur : vérifiées contre les documents de l'étudiant ────
// Le navigateur envoie les [[QUELLE doc=… seite=…]]phrase[[/QUELLE]] d'une
// réponse ; on répond, pour chacune : le document existe-t-il chez CET
// étudiant, la phrase y est-elle, et sur quelle page (lib/citations.ts).
// Lecture seule, sans modèle, sans coût.
const CitationsBody = z.object({
  citations: z
    .array(
      z.object({
        doc: z.string().max(300).nullable().optional(),
        page: z.number().int().positive().max(100_000).nullable().optional(),
        excerpt: z.string().min(1).max(2_000),
      }),
    )
    .min(1)
    .max(12),
  // La portée de la conversation : la même que celle de la question.
  documentId: z.string().max(128).nullable().optional(),
  subjectId: z.string().max(128).nullable().optional(),
  semesterId: z.string().max(128).nullable().optional(),
});
/** Au-delà, on ne relit pas tout le texte d'un compte pour une citation dont le titre ne désigne rien. */
const CITATION_SCAN_DOCS = 60;

app.post("/api/documents/citations/verify", async (c) => {
  const session = await requestSession(c.req.raw);
  if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
  const parsed = CitationsBody.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "invalid body" }, 400);
  const { citations, documentId, subjectId, semesterId } = parsed.data;
  const userId = session.user.id;

  // Les documents de CE compte, dans la portée de la conversation. D'abord
  // sans leur texte : titre, pages, original.
  const mine = eq(document.userId, userId);
  const scope = documentId ? and(mine, eq(document.id, documentId)) : subjectId ? and(mine, eq(document.subjectId, subjectId)) : semesterId ? and(mine, eq(document.semesterId, semesterId)) : mine;
  const light = await db
    .select({ id: document.id, title: document.title, pageCount: document.pageCount, fileKey: document.fileKey })
    .from(document)
    .where(scope)
    .orderBy(desc(document.createdAt));

  // Le texte n'est lu que pour les documents que les titres désignent. Si un
  // titre ne désigne rien, la phrase est cherchée dans les plus récents.
  const wanted = new Set<string>();
  let scanAll = false;
  for (const cit of citations) {
    const named = docsByTitle(light, cit.doc ?? null);
    if (named.length === 0) scanAll = true;
    for (const d of named) wanted.add(d.id);
  }
  const ids = scanAll ? [...new Set([...wanted, ...light.slice(0, CITATION_SCAN_DOCS).map((d) => d.id)])] : [...wanted];
  const texts = ids.length > 0 ? await db.select({ id: document.id, textContent: document.textContent }).from(document).where(and(mine, inArray(document.id, ids))) : [];
  const textOf = new Map(texts.map((t) => [t.id, t.textContent]));
  const docs = light.filter((d) => textOf.has(d.id)).map((d) => ({ id: d.id, title: d.title, pageCount: d.pageCount, textContent: textOf.get(d.id) ?? "" }));

  const results = citations.map((cit) => {
    const verdict = verifyCitation({ doc: cit.doc ?? null, page: cit.page ?? null, excerpt: cit.excerpt }, docs);
    const fileKey = light.find((d) => d.id === verdict.documentId)?.fileKey ?? null;
    // `pdf` : l'original est un PDF, donc lisible page par page dans le lecteur.
    return { ...verdict, original: Boolean(fileKey), pdf: Boolean(fileKey && /\.pdf$/i.test(fileKey)) };
  });
  return c.json({ results });
});

export default app;
