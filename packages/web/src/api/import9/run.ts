import { PutObjectCommand } from "@aws-sdk/client-s3";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../database";
import { courseVideo, document, flashcard, semester, subject } from "../database/schema";
import { S3_BUCKET, s3 } from "../lib/s3";
import { VIDEO_MIME, parseNeufVideoName } from "../lib/course-video";
import { ensureCourseVideoTable } from "../lib/course-video-table";
import { NEUF_COLORS, NEUF_SEMESTER_NAME, cleanTitle, docKindOf, joinPages, subjectNameOf } from "./mapping";

/**
 * Copie à sens unique de l'app de révision 9/9 (Supabase) vers TRED.
 *
 * Demande du fondateur (22 déc. 2026) : « tous les fichiers de révision dans
 * TRED, sans rien supprimer, et les deux synchronisés ». Donc :
 *   - on lit 9/9, on n'y écrit JAMAIS ;
 *   - on ajoute dans TRED ce qui manque, on ne supprime ni ne remplace rien ;
 *   - relancer la copie ne refait que ce qui est nouveau dans 9/9 (chaque
 *     élément copié garde l'identifiant de 9/9 : clé du fichier, sourceId).
 *
 * Le compte 9/9 est celui qui a la MÊME adresse e-mail, vérifiée, que le
 * compte TRED connecté. La clé de service de 9/9 reste sur le serveur
 * (NEUF_SUPABASE_SERVICE_KEY, posée par le fondateur dans Railway).
 *
 * Le progrès des cartes n'est pas repris : 9/9 planifie en FSRS, TRED en
 * SM-2. Une carte copiée arrive comme neuve.
 */

export interface ImportStatus {
  state: "idle" | "running" | "done" | "failed";
  step: "" | "account" | "subjects" | "documents" | "cards" | "videos";
  documents: { added: number; skipped: number; total: number };
  cards: { added: number; skipped: number; total: number };
  videos: { added: number; skipped: number; total: number };
  failures: number;
  error: string | null;
  startedAt: number | null;
  finishedAt: number | null;
}

const statuses = new Map<string, ImportStatus>();

const blank = (): ImportStatus => ({
  state: "idle",
  step: "",
  documents: { added: 0, skipped: 0, total: 0 },
  cards: { added: 0, skipped: 0, total: 0 },
  videos: { added: 0, skipped: 0, total: 0 },
  failures: 0,
  error: null,
  startedAt: null,
  finishedAt: null,
});

export function importStatus(userId: string): ImportStatus {
  return statuses.get(userId) ?? blank();
}

const DEFAULT_URL = "https://qjruoqntqatgfrpauwcq.supabase.co";

export function neufConfigured(): boolean {
  return Boolean(process.env.NEUF_SUPABASE_SERVICE_KEY);
}

function neuf() {
  const url = (process.env.NEUF_SUPABASE_URL || DEFAULT_URL).replace(/\/+$/, "");
  const key = process.env.NEUF_SUPABASE_SERVICE_KEY ?? "";
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  const enc = (path: string) => path.split("/").map(encodeURIComponent).join("/");

  async function json<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${url}${path}`, { ...init, headers: { ...headers, ...init?.headers }, signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`9/9 ${res.status} sur ${path.split("?")[0]}`);
    return (await res.json()) as T;
  }

  return {
    /** Toutes les lignes d'une table, page après page. */
    async rows<T>(table: string, query: string): Promise<T[]> {
      const out: T[] = [];
      for (let offset = 0; ; offset += 1000) {
        const page = await json<T[]>(`/rest/v1/${table}?${query}&limit=1000&offset=${offset}`);
        out.push(...page);
        if (page.length < 1000) return out;
      }
    },
    async findUserId(email: string): Promise<string | null> {
      const wanted = email.trim().toLowerCase();
      for (let page = 1; page <= 50; page++) {
        const data = await json<{ users?: { id: string; email?: string | null }[] }>(`/auth/v1/admin/users?page=${page}&per_page=200`);
        const users = data.users ?? [];
        const hit = users.find((u) => (u.email ?? "").trim().toLowerCase() === wanted);
        if (hit) return hit.id;
        if (users.length < 200) return null;
      }
      return null;
    },
    async listObjects(bucket: string, prefix: string): Promise<{ name: string; size: number }[]> {
      const out: { name: string; size: number }[] = [];
      for (let offset = 0; ; offset += 1000) {
        const page = await json<{ name: string; id: string | null; metadata?: { size?: number } | null }[]>(`/storage/v1/object/list/${bucket}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
        });
        for (const o of page) if (o.id) out.push({ name: o.name, size: o.metadata?.size ?? 0 });
        if (page.length < 1000) return out;
      }
    },
    async download(bucket: string, key: string): Promise<Uint8Array> {
      const res = await fetch(`${url}/storage/v1/object/${bucket}/${enc(key)}`, { headers, signal: AbortSignal.timeout(300_000) });
      if (!res.ok) throw new Error(`9/9 ${res.status} au téléchargement`);
      return new Uint8Array(await res.arrayBuffer());
    },
  };
}

interface NeufSubject {
  id: string;
  data: { id: string; code?: string; nameDe?: string; order?: number; archived?: boolean };
}
interface NeufChapter {
  id: string;
  data: { id: string; titleDe?: string; subjectId?: string; order?: number };
}
interface NeufFile {
  id: string;
  name: string;
  kind: string | null;
  subject_id: string | null;
  storage_key: string | null;
  page_count: number | null;
}
interface NeufCard {
  id: string;
  data: { id: string; front?: string; back?: string; subjectId?: string; chapterId?: string | null; suspended?: boolean };
}

/** Lance la copie en arrière-plan. `false` si une copie tourne déjà pour ce compte. */
export function startImport(userId: string, email: string): boolean {
  if (statuses.get(userId)?.state === "running") return false;
  const status: ImportStatus = { ...blank(), state: "running", startedAt: Date.now() };
  statuses.set(userId, status);
  void runImport(userId, email, status).then(
    () => {
      status.state = "done";
      status.step = "";
      status.finishedAt = Date.now();
    },
    (err: unknown) => {
      const msg = (err as Error)?.message ?? "";
      status.state = "failed";
      status.error = msg === "no_account" ? "no_account" : "failed";
      status.finishedAt = Date.now();
      if (msg !== "no_account") console.error("[import-9sur9]", msg.slice(0, 200));
    },
  );
  return true;
}

async function runImport(userId: string, email: string, status: ImportStatus) {
  const api = neuf();

  status.step = "account";
  const nuid = await api.findUserId(email);
  if (!nuid) throw new Error("no_account");
  const mine = `user_id=eq.${encodeURIComponent(nuid)}`;

  // ── Fächer : un semestre « Révisions 9/9 », un Fach par matière ─────────
  status.step = "subjects";
  const [neufSubjects, neufChapters] = await Promise.all([
    api.rows<NeufSubject>("sync_subjects", `select=id,data&${mine}&deleted=eq.false`),
    api.rows<NeufChapter>("sync_chapters", `select=id,data&${mine}&deleted=eq.false`),
  ]);
  const subjectMap = await ensureSubjects(userId, neufSubjects);
  const chapters = new Map(neufChapters.map((c) => [c.id, c.data]));
  const codeOf = new Map(neufSubjects.map((s) => [s.id, s.data.code ?? s.id]));

  // ── Documents : l'original dans le stockage, le texte de 9/9 en base ────
  status.step = "documents";
  const files = await api.rows<NeufFile>("course_files", `select=id,name,kind,subject_id,storage_key,page_count&${mine}&storage_key=not.is.null&order=path`);
  status.documents.total = files.length;
  const existingKeys = new Set(
    (await db.select({ k: document.fileKey }).from(document).where(eq(document.userId, userId))).map((r) => r.k).filter(Boolean) as string[],
  );
  for (const f of files) {
    const ext = (f.storage_key!.split(".").pop() ?? "pdf").toLowerCase().replace(/[^a-z0-9]/g, "") || "pdf";
    const fileKey = `documents/${userId}/9sur9-${f.id}.${ext}`;
    if (existingKeys.has(fileKey)) {
      status.documents.skipped++;
      continue;
    }
    try {
      const [bytes, pages] = await Promise.all([
        api.download("revision-9sur9", f.storage_key!),
        api.rows<{ page: number; content: string | null }>("course_pages", `select=page,content&${mine}&file_id=eq.${encodeURIComponent(f.id)}&order=page`),
      ]);
      await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET, Key: fileKey, Body: bytes, ContentType: ext === "pdf" ? "application/pdf" : "application/octet-stream" }));
      const text = joinPages(pages);
      const target = f.subject_id ? subjectMap.get(f.subject_id) : undefined;
      await db.insert(document).values({
        id: crypto.randomUUID(),
        userId,
        semesterId: target?.semesterId ?? subjectMap.semesterId,
        subjectId: target?.id ?? null,
        title: cleanTitle(f.name),
        kind: docKindOf(f.kind),
        textContent: text,
        fileKey,
        pageCount: f.page_count ?? pages.length,
        charCount: text.length,
      });
      existingKeys.add(fileKey);
      status.documents.added++;
    } catch (err) {
      status.failures++;
      console.error("[import-9sur9] document", (err as Error).message?.slice(0, 200));
    }
  }

  // ── Cartes : neuves dans TRED (FSRS ≠ SM-2) ──────────────────────────────
  status.step = "cards";
  const cards = (await api.rows<NeufCard>("sync_cards", `select=id,data&${mine}&deleted=eq.false`)).filter(
    (c) => !c.data.suspended && (c.data.front ?? "").trim() && (c.data.back ?? "").trim(),
  );
  status.cards.total = cards.length;
  const haveCards = new Set(
    (await db.select({ s: flashcard.sourceId }).from(flashcard).where(and(eq(flashcard.userId, userId), eq(flashcard.sourceType, "9sur9")))).map((r) => r.s),
  );
  const fresh = cards.filter((c) => !haveCards.has(c.id));
  status.cards.skipped = cards.length - fresh.length;
  const now = new Date();
  for (let i = 0; i < fresh.length; i += 50) {
    const rows = fresh.slice(i, i + 50).map((c) => {
      const chap = c.data.chapterId ? chapters.get(c.data.chapterId) : undefined;
      const code = codeOf.get(c.data.subjectId ?? "") ?? "";
      return {
        id: crypto.randomUUID(),
        userId,
        frontContent: c.data.front!.slice(0, 4000),
        backContent: c.data.back!.slice(0, 8000),
        topic: (chap?.titleDe ?? code).slice(0, 200),
        sourceType: "9sur9",
        sourceId: c.id,
        sourceLabel: `9/9 · ${code}`.slice(0, 200),
        nextReviewDate: now,
      };
    });
    await db.insert(flashcard).values(rows);
    status.cards.added += rows.length;
  }

  // ── Vidéos : rangées par Fach et par chapitre ────────────────────────────
  status.step = "videos";
  await ensureCourseVideoTable();
  const objects = (await api.listObjects("cours-videos", `${nuid}/`)).filter((o) => parseNeufVideoName(o.name));
  status.videos.total = objects.length;
  const haveVideos = new Set(
    (await db.select({ s: courseVideo.sourceId }).from(courseVideo).where(and(eq(courseVideo.userId, userId), eq(courseVideo.source, "9sur9")))).map((r) => r.s),
  );
  for (const o of objects) {
    if (haveVideos.has(o.name)) {
      status.videos.skipped++;
      continue;
    }
    const parsed = parseNeufVideoName(o.name)!;
    const ext = (o.name.split(".").pop() ?? "mp4").toLowerCase();
    try {
      const bytes = await api.download("cours-videos", `${nuid}/${o.name}`);
      const id = crypto.randomUUID();
      const fileKey = `videos/${userId}/${id}.${ext}`;
      await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET, Key: fileKey, Body: bytes, ContentType: VIDEO_MIME[ext] ?? "video/mp4" }));
      const chap = chapters.get(parsed.chapterId);
      const target = chap?.subjectId ? subjectMap.get(chap.subjectId) : undefined;
      await db.insert(courseVideo).values({
        id,
        userId,
        subjectId: target?.id ?? null,
        chapter: (chap?.titleDe ?? parsed.chapterId).slice(0, 200),
        title: parsed.title,
        fileKey,
        size: bytes.byteLength,
        position: (chap?.order ?? 0) * 100 + parsed.position,
        source: "9sur9",
        sourceId: o.name,
      });
      haveVideos.add(o.name);
      status.videos.added++;
    } catch (err) {
      status.failures++;
      console.error("[import-9sur9] vidéo", (err as Error).message?.slice(0, 200));
    }
  }
}

type SubjectMap = Map<string, { id: string; semesterId: string }> & { semesterId: string };

/** Le semestre « Révisions 9/9 » et un Fach par matière de 9/9 — créés une fois, retrouvés ensuite par leur nom. */
async function ensureSubjects(userId: string, neufSubjects: NeufSubject[]): Promise<SubjectMap> {
  const [sem] = await db
    .select({ id: semester.id })
    .from(semester)
    .where(and(eq(semester.userId, userId), eq(semester.name, NEUF_SEMESTER_NAME)))
    .limit(1);
  const semesterId = sem?.id ?? crypto.randomUUID();
  if (!sem) await db.insert(semester).values({ id: semesterId, userId, name: NEUF_SEMESTER_NAME });

  const names = neufSubjects.map((s) => subjectNameOf(s.data));
  const existing = names.length
    ? await db
        .select({ id: subject.id, name: subject.name })
        .from(subject)
        .where(and(eq(subject.userId, userId), eq(subject.semesterId, semesterId), inArray(subject.name, names)))
    : [];
  const byName = new Map(existing.map((s) => [s.name, s.id]));

  const map = new Map() as SubjectMap;
  map.semesterId = semesterId;
  const sorted = [...neufSubjects].sort((a, b) => (a.data.order ?? 0) - (b.data.order ?? 0));
  for (const [i, s] of sorted.entries()) {
    const name = subjectNameOf(s.data);
    let id = byName.get(name);
    if (!id) {
      id = crypto.randomUUID();
      await db.insert(subject).values({ id, userId, semesterId, name, color: NEUF_COLORS[i % NEUF_COLORS.length], position: i });
      byName.set(name, id);
    }
    map.set(s.id, { id, semesterId });
  }
  return map;
}

