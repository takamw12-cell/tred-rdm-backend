import { sql } from "drizzle-orm";
import { db } from "../database";

/**
 * La table `course_video` (database/schema.ts) est créée ici, à la première
 * lecture, si elle manque. Pas besoin d'attendre qu'un script de migration
 * tourne sur Turso : la page Vidéos et la copie depuis 9/9 marchent dès le
 * déploiement. `CREATE … IF NOT EXISTS` ne touche jamais une table présente.
 */
let ready: Promise<void> | null = null;

export function ensureCourseVideoTable(): Promise<void> {
  ready ??= (async () => {
    await db.run(sql`CREATE TABLE IF NOT EXISTS course_video (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      subject_id TEXT,
      chapter TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      file_key TEXT NOT NULL,
      size INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'upload',
      source_id TEXT,
      created_at INTEGER NOT NULL
    )`);
    await db.run(sql`CREATE INDEX IF NOT EXISTS course_video_user_idx ON course_video (user_id, subject_id)`);
    await db.run(sql`CREATE INDEX IF NOT EXISTS course_video_source_idx ON course_video (user_id, source, source_id)`);
  })().catch((err: unknown) => {
    ready = null; // la prochaine requête réessaie
    throw err;
  });
  return ready;
}

