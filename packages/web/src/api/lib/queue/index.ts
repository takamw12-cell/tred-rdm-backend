import { Queue, type ConnectionOptions, type JobsOptions } from "bullmq";
import IORedis from "ioredis";
import type { VideoRequest, VideoSource } from "../video-script";

/**
 * Les files de travaux (Redis + BullMQ).
 *
 * ── Pourquoi ──────────────────────────────────────────────────────────────
 *
 * L'import d'un document et la vidéo explicative prennent de dix secondes à
 * plusieurs minutes. Faits dans le service web, ils occupent le processeur et
 * la mémoire du processus qui répond à tous les autres étudiants. Ici, le
 * service web ne fait que DÉPOSER un travail ; un service à part
 * (`src/worker.ts`) le traite. On ajoute des workers sans toucher au web.
 *
 * ── Inerte sans REDIS_URL ─────────────────────────────────────────────────
 *
 * Sans REDIS_URL, `queueConfigured()` est faux et l'application se comporte
 * exactement comme avant : import dans la requête, vidéo dans le processus
 * web. Si Redis tombe en cours de route, ou si aucun worker ne tourne,
 * `queueReady()` devient faux et l'appelant retombe sur ce même chemin.
 */

export const IMPORT_QUEUE = "import-pdf";
export const VIDEO_QUEUE = "generate-video";

/** 1 essai + 2 reprises, attente exponentielle : 5 s puis 10 s. */
export const RETRY: Pick<JobsOptions, "attempts" | "backoff"> = {
  attempts: 3,
  backoff: { type: "exponential", delay: 5_000 },
};

export interface ImportJobData {
  userId: string;
  /** Identifiant du futur document (déjà dans la clé de stockage). */
  documentId: string;
  /** Clé de l'original dans le stockage objet. */
  fileKey: string;
  filename: string;
  title: string;
  kind: "vorlesung" | "uebung" | "klausur" | "other";
  semesterId: string | null;
  subjectId: string | null;
}

export interface ImportJobResult {
  documentId: string;
  pageCount: number;
  ocr: boolean;
}

export interface VideoJobData {
  /** Les crédits pris au lancement, à rendre si la vidéo échoue pour de bon. */
  charged?: number;
  /** Identifiant de la ligne `generated_video` (c'est aussi le jobId). */
  id: string;
  userId: string;
  req: VideoRequest;
  sources: VideoSource[];
  voiceId: string;
  professor: string;
}

export function redisUrl(): string | null {
  return process.env.REDIS_URL?.trim() || null;
}

/** Les files ne servent que si Redis ET le stockage objet sont branchés. */
export function queueConfigured(): boolean {
  return Boolean(redisUrl() && process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID);
}

/**
 * Connexion Redis du worker. `family: 0` : le réseau privé de Railway résout
 * en IPv6, ioredis ne tente que l'IPv4 par défaut. `maxRetriesPerRequest: null`
 * est exigé par BullMQ : le worker attend que Redis revienne au lieu
 * d'abandonner ses travaux.
 */
export function workerConnection(): ConnectionOptions {
  const url = redisUrl();
  if (!url) throw new Error("REDIS_URL manquant");
  return { url, family: 0, maxRetriesPerRequest: null };
}

/**
 * Connexion du service web (qui dépose les travaux) : une seule, partagée par
 * les files. Elle échoue vite — une requête HTTP ne doit jamais rester
 * suspendue parce que Redis ne répond pas.
 */
let producer: IORedis | null = null;
function producerConnection(): IORedis {
  if (!producer) {
    const url = redisUrl();
    if (!url) throw new Error("REDIS_URL manquant");
    producer = new IORedis(url, { family: 0, maxRetriesPerRequest: 1, connectTimeout: 5_000 });
    // Sans écouteur, une coupure Redis ferait tomber le processus.
    producer.on("error", (err) => console.error("[queue] redis", err.message));
  }
  return producer;
}

/* ── Y a-t-il un worker ? ───────────────────────────────────────────────── */

/**
 * Chaque worker pose cette clé toutes les 10 s ; elle expire seule au bout de
 * 35 s. Tant qu'elle est là, quelqu'un traite la file.
 *
 * Sans ce contrôle, un service web qui a REDIS_URL mais dont le worker est
 * arrêté (déploiement en cours, plantage, service pas encore créé) déposerait
 * des travaux que personne ne prend : l'étudiant regarderait une barre de
 * progression immobile. Ici, pas de worker = pas de file : l'import est traité
 * dans la requête, comme avant.
 */
export const WORKER_HEARTBEAT_KEY = "tred:worker:heartbeat";
export const HEARTBEAT_EVERY_MS = 10_000;
export const HEARTBEAT_TTL_S = 35;
/** Le service web relit la clé toutes les 5 s ; au-delà de 20 s sans lecture réussie, il ne s'y fie plus. */
const HEARTBEAT_CHECK_MS = 5_000;
const HEARTBEAT_TRUST_MS = 20_000;

let workerSeenAt = 0;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

/** La dernière lecture du battement est-elle assez récente pour s'y fier ? (pure, testée) */
export function heartbeatFresh(seenAt: number, now = Date.now()): boolean {
  return seenAt > 0 && now - seenAt < HEARTBEAT_TRUST_MS;
}

async function checkWorker(): Promise<void> {
  try {
    const redis = producerConnection();
    if (redis.status !== "ready") return;
    workerSeenAt = (await redis.exists(WORKER_HEARTBEAT_KEY)) === 1 ? Date.now() : 0;
  } catch {
    /* Redis hoquette : la dernière lecture vieillit toute seule et cesse de compter */
  }
}

function watchWorker(): void {
  if (heartbeatTimer) return;
  producerConnection().on("ready", () => void checkWorker());
  heartbeatTimer = setInterval(() => void checkWorker(), HEARTBEAT_CHECK_MS);
  // Ne retient pas le processus à l'arrêt.
  heartbeatTimer.unref?.();
  void checkWorker();
}

/** Redis répond ET un worker est là, maintenant ? Sinon l'appelant prend le chemin sans file. */
export function queueReady(): boolean {
  return queueConfigured() && producerConnection().status === "ready" && heartbeatFresh(workerSeenAt);
}

const queues = new Map<string, Queue>();

function queue(name: string): Queue {
  let q = queues.get(name);
  if (!q) {
    q = new Queue(name, {
      connection: producerConnection(),
      defaultJobOptions: {
        ...RETRY,
        // Un travail terminé reste lisible une heure (le navigateur vient y
        // lire son résultat), un échec un jour (pour comprendre une panne).
        removeOnComplete: { age: 3600, count: 5000 },
        removeOnFail: { age: 24 * 3600, count: 5000 },
      },
    });
    q.on("error", (err) => console.error(`[queue] ${name}`, err.message));
    queues.set(name, q);
  }
  return q;
}

export const importQueue = (): Queue<ImportJobData, ImportJobResult> => queue(IMPORT_QUEUE) as Queue<ImportJobData, ImportJobResult>;
export const videoQueue = (): Queue<VideoJobData, void> => queue(VIDEO_QUEUE) as Queue<VideoJobData, void>;

/** Ouvre les connexions au démarrage du service web : le premier dépôt ne paie pas la connexion. */
export function warmQueues(): void {
  if (!queueConfigured()) return;
  importQueue();
  videoQueue();
  watchWorker();
}

/** Identifiant d'un travail d'import : imprévisible, sans « : » (interdit par BullMQ). */
export function newImportJobId(): string {
  return `imp_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
}
export const IMPORT_JOB_ID_RE = /^imp_[a-f0-9]{24}$/;

/** Taille des files, pour /api/health/queues et le test de charge. */
export async function queueDepths(): Promise<Record<string, Record<string, number>>> {
  const out: Record<string, Record<string, number>> = {};
  for (const q of [importQueue(), videoQueue()]) {
    out[q.name] = await q.getJobCounts("waiting", "active", "delayed", "failed");
  }
  return out;
}

export async function closeQueues(): Promise<void> {
  await Promise.all([...queues.values()].map((q) => q.close().catch(() => {})));
  queues.clear();
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  heartbeatTimer = null;
  workerSeenAt = 0;
  producer?.disconnect();
  producer = null;
}

/** Codes d'échec que le navigateur sait traduire. */
export const IMPORT_ERRORS = ["unsupported_format", "scan_unreadable", "no_text", "document_limit", "password_protected", "corrupted_file", "extraction_failed"] as const;
export type ImportError = (typeof IMPORT_ERRORS)[number];

/**
 * Un PDF qui ne s'ouvrira JAMAIS, quel que soit le nombre d'essais : protégé
 * par un mot de passe, ou abîmé. pdf.js le dit par le NOM de son erreur
 * (mesuré le 14 nov. 2026 : `PasswordException` « No password given »,
 * `InvalidPDFException` « Invalid PDF structure. »). On lit le nom et non la
 * classe : sur le chemin sans file, l'erreur revient d'un autre fil et n'est
 * plus une instance de rien. `null` : une autre panne, qui peut être passagère.
 */
export function extractionRefusal(err: unknown): Extract<ImportError, "password_protected" | "corrupted_file"> | null {
  const name = String((err as { name?: unknown } | null)?.name ?? "");
  const message = String((err as { message?: unknown } | null)?.message ?? "");
  if (name === "PasswordException" || /no password given|incorrect password/i.test(message)) return "password_protected";
  if (name === "InvalidPDFException" || /invalid pdf structure/i.test(message)) return "corrupted_file";
  return null;
}

export function importErrorCode(reason: string | undefined): ImportError {
  return (IMPORT_ERRORS as readonly string[]).includes(reason ?? "") ? (reason as ImportError) : "extraction_failed";
}

export type JobStatus = "pending" | "processing" | "done" | "failed";

/** État BullMQ → état public. Une reprise en attente (`delayed`) reste « processing » : le travail a commencé. */
export function publicStatus(state: string, attemptsMade: number): JobStatus {
  if (state === "completed") return "done";
  if (state === "failed") return "failed";
  if (state === "active") return "processing";
  if (state === "delayed" && attemptsMade > 0) return "processing";
  return "pending";
}

export const VIDEO_JOB_ID_RE = /^gv_[a-f0-9]{20}$/;

/** Étape d'une vidéo (`generated_video.status`) → état public et avancement. */
export function videoJobView(rowStatus: string): { status: JobStatus; progress: number } {
  if (rowStatus === "done") return { status: "done", progress: 100 };
  if (rowStatus === "failed") return { status: "failed", progress: 0 };
  if (rowStatus === "script") return { status: "processing", progress: 35 };
  if (rowStatus === "voice") return { status: "processing", progress: 70 };
  // Vidéo dessinée : le dessin (« drawing:42 » = 42 % des images), puis l'assemblage.
  if (rowStatus.startsWith("drawing")) return { status: "processing", progress: 75 + Math.round((Number(rowStatus.split(":")[1]) || 0) * 0.2) };
  if (rowStatus === "assembly") return { status: "processing", progress: 97 };
  return { status: "pending", progress: 5 };
}
