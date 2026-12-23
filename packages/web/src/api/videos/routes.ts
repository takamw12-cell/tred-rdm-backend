import type { Hono } from "hono";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { and, asc, eq } from "drizzle-orm";
import { auth } from "../auth";
import { db } from "../database";
import { courseVideo, semester, subject } from "../database/schema";
import { S3_BUCKET, s3 } from "../lib/s3";
import { storedObjectReader } from "../lib/document-storage";
import { streamDocument } from "../lib/document-stream";
import { MAX_VIDEO_BYTES, VIDEO_MIME, looksLikeVideo } from "../lib/course-video";
import { ensureCourseVideoTable } from "../lib/course-video-table";
import { importStatus, neufConfigured, startImport } from "../import9/run";
import { USER_LIMITS, userRateLimit } from "../middleware/rate-limit";

/**
 * Vidéos de cours, rangées par Fach et par chapitre (page /videos), et la
 * copie depuis l'app de révision 9/9.
 *
 *   GET    /api/videos               mes vidéos + mes Fächer + l'état de la copie 9/9
 *   POST   /api/videos/upload        une vidéo (multipart : file, subjectId?, chapter?, title?)
 *   GET    /api/videos/:id/stream    la vidéo, par plages (lecteur HTML5)
 *   DELETE /api/videos/:id           retire une de MES vidéos
 *   GET    /api/import-9sur9         l'état de la copie
 *   POST   /api/import-9sur9         lance la copie (sens unique, sans suppression)
 *
 * Chaque lecture filtre sur le compte de la session : la vidéo d'un autre
 * compte n'existe pas (404).
 */
async function sessionOf(headers: Headers) {
  return auth.api.getSession({ headers });
}

export function registerCourseVideoRoutes(app: Hono) {
  app.get("/api/videos", async (c) => {
    const session = await sessionOf(c.req.raw.headers);
    if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
    const uid = session.user.id;
    try {
      await ensureCourseVideoTable();
      const [videos, subjects] = await Promise.all([
        db
          .select({
            id: courseVideo.id,
            subjectId: courseVideo.subjectId,
            chapter: courseVideo.chapter,
            title: courseVideo.title,
            size: courseVideo.size,
            position: courseVideo.position,
            source: courseVideo.source,
            createdAt: courseVideo.createdAt,
          })
          .from(courseVideo)
          .where(eq(courseVideo.userId, uid))
          .orderBy(asc(courseVideo.position), asc(courseVideo.createdAt)),
        db
          .select({ id: subject.id, name: subject.name, color: subject.color, semesterName: semester.name })
          .from(subject)
          .leftJoin(semester, eq(semester.id, subject.semesterId))
          .where(eq(subject.userId, uid))
          .orderBy(asc(subject.position)),
      ]);
      return c.json({
        videos,
        subjects,
        import: { available: neufConfigured() && Boolean(session.user.emailVerified), status: importStatus(uid) },
      });
    } catch (err) {
      console.error("[videos] liste", (err as Error).message?.slice(0, 200));
      return c.json({ error: "failed" }, 500);
    }
  });

  app.post("/api/videos/upload", async (c) => {
    const session = await sessionOf(c.req.raw.headers);
    if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
    const uid = session.user.id;

    const announced = Number(c.req.header("content-length") ?? 0);
    if (announced > MAX_VIDEO_BYTES + 1024 * 1024) return c.json({ error: "file_too_large", maxBytes: MAX_VIDEO_BYTES }, 413);

    const form = await c.req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return c.json({ error: "invalid body" }, 400);
    if (file.size > MAX_VIDEO_BYTES) return c.json({ error: "file_too_large", maxBytes: MAX_VIDEO_BYTES }, 413);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const real = looksLikeVideo(bytes);
    if (!real) return c.json({ error: "unsupported_format" }, 415);

    const str = (k: string, max: number) => {
      const v = form?.get(k);
      return typeof v === "string" ? v.trim().slice(0, max) : "";
    };
    // Compté après les contrôles : un fichier refusé ne consomme pas la limite.
    const limited = await userRateLimit(c, uid, USER_LIMITS.import());
    if (limited) return limited;
    let subjectId: string | null = str("subjectId", 128) || null;
    try {
      await ensureCourseVideoTable();
      if (subjectId) {
        const [own] = await db.select({ id: subject.id }).from(subject).where(and(eq(subject.id, subjectId), eq(subject.userId, uid))).limit(1);
        if (!own) subjectId = null;
      }
      const nameExt = (file.name.split(".").pop() ?? "").toLowerCase();
      const ext = real === "webm" ? "webm" : nameExt in VIDEO_MIME && nameExt !== "webm" ? nameExt : "mp4";
      const id = crypto.randomUUID();
      const fileKey = `videos/${uid}/${id}.${ext}`;
      await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET, Key: fileKey, Body: bytes, ContentType: VIDEO_MIME[ext] ?? "video/mp4" }));
      const title = str("title", 200) || file.name.replace(/\.[a-z0-9]{2,4}$/i, "").slice(0, 200) || "Video";
      const position = Number.parseInt(str("position", 6), 10);
      await db.insert(courseVideo).values({
        id,
        userId: uid,
        subjectId,
        chapter: str("chapter", 200),
        title,
        fileKey,
        size: bytes.byteLength,
        position: Number.isFinite(position) ? position : 10_000,
        source: "upload",
      });
      return c.json({ id }, 201);
    } catch (err) {
      console.error("[videos] envoi", (err as Error).message?.slice(0, 200));
      return c.json({ error: "upload_failed" }, 500);
    }
  });

  app.get("/api/videos/:id/stream", async (c) => {
    const session = await sessionOf(c.req.raw.headers);
    return streamDocument(
      { userId: session?.user.id ?? null, documentId: c.req.param("id"), range: c.req.header("range") },
      {
        findOwned: async (id, userId) => {
          await ensureCourseVideoTable();
          const [row] = await db
            .select({ fileKey: courseVideo.fileKey, title: courseVideo.title })
            .from(courseVideo)
            .where(and(eq(courseVideo.id, id), eq(courseVideo.userId, userId)))
            .limit(1);
          return row ?? null;
        },
        getObject: storedObjectReader(s3, S3_BUCKET),
        mime: (ext) => VIDEO_MIME[ext] ?? "video/mp4",
      },
    );
  });

  app.delete("/api/videos/:id", async (c) => {
    const session = await sessionOf(c.req.raw.headers);
    if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
    const uid = session.user.id;
    try {
      await ensureCourseVideoTable();
      const [row] = await db
        .select({ fileKey: courseVideo.fileKey })
        .from(courseVideo)
        .where(and(eq(courseVideo.id, c.req.param("id")), eq(courseVideo.userId, uid)))
        .limit(1);
      if (!row) return c.json({ error: "not_found" }, 404);
      await db.delete(courseVideo).where(and(eq(courseVideo.id, c.req.param("id")), eq(courseVideo.userId, uid)));
      void s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: row.fileKey })).catch((err: unknown) => {
        console.error("[videos] fichier non retiré", (err as Error).message?.slice(0, 200));
      });
      return c.json({ ok: true });
    } catch (err) {
      console.error("[videos] retrait", (err as Error).message?.slice(0, 200));
      return c.json({ error: "failed" }, 500);
    }
  });

  app.get("/api/import-9sur9", async (c) => {
    const session = await sessionOf(c.req.raw.headers);
    if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
    return c.json({ available: neufConfigured() && Boolean(session.user.emailVerified), status: importStatus(session.user.id) });
  });

  app.post("/api/import-9sur9", async (c) => {
    const session = await sessionOf(c.req.raw.headers);
    if (!session) return c.json({ error: "UNAUTHORIZED" }, 401);
    if (!neufConfigured()) return c.json({ error: "not_configured" }, 503);
    // L'adresse doit être VÉRIFIÉE : c'est elle qui désigne le compte 9/9 à copier.
    if (!session.user.emailVerified) return c.json({ error: "email_not_verified" }, 403);
    const started = startImport(session.user.id, session.user.email);
    return c.json({ started, status: importStatus(session.user.id) }, started ? 202 : 200);
  });
}
