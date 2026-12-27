import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { call } from "@orpc/server";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";
import * as schema from "../src/api/database/schema";

/** Créer et supprimer un dossier depuis « Meine Fächer », sur une base temporaire. */
let client: Client;
let dir: string;
let user = "lena";
// biome-ignore lint/suspicious/noExplicitAny: la route est importée après les remplacements
let subjects: any;

const ddl = (t: SQLiteTable) => {
  const c = getTableConfig(t);
  return `CREATE TABLE "${c.name}" (${c.columns.map((k) => `"${k.name}" ${k.getSQLType()}${k.primary ? " PRIMARY KEY" : ""}`).join(", ")})`;
};
const run = (p: unknown, input?: unknown) => call(p as never, input as never, { context: { headers: new Headers() } as never });
const rows = async (sql: string) => (await client.execute(sql)).rows.map((r) => ({ ...r }));

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "tred-subjects-"));
  client = createClient({ url: `file:${join(dir, "t.db").replaceAll("\\", "/")}` });
  for (const t of [schema.document, schema.subject, schema.semester, schema.studyProgramFach, schema.courseVideo]) await client.execute(ddl(t));
  const db = drizzle(client, { schema });
  const { base } = await import("../src/api/__core/app");
  mock.module("../src/api/database", () => ({ db }));
  mock.module("../src/api/middleware/auth", () => ({ authed: base.use(({ next }) => next({ context: { user: { id: user } } })) }));
  ({ subjects } = await import("../src/api/routes/subjects"));
});
afterAll(() => {
  client.close();
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // Windows garde parfois le fichier ouvert : dossier temporaire, sans conséquence.
  }
});

describe("dossiers de « Meine Fächer »", () => {
  test("créer sans semestre : un premier semestre naît, puis il est réutilisé", async () => {
    await run(subjects.create, { name: "ELT" });
    await run(subjects.create, { name: "Leer" });
    expect(await rows("SELECT user_id FROM semester")).toEqual([{ user_id: "lena" }]);
    expect(await rows("SELECT name FROM subject ORDER BY position")).toEqual([{ name: "ELT" }, { name: "Leer" }]);
  });

  test("supprimer garde les documents, les vidéos et le plan", async () => {
    const [{ id }] = (await rows("SELECT id FROM subject WHERE name='ELT'")) as { id: string }[];
    await client.execute({ sql: "INSERT INTO document (id,user_id,subject_id,title) VALUES ('d','lena',?,'Skript')", args: [id] });
    await client.execute({ sql: "INSERT INTO course_video (id,user_id,subject_id,title,file_key) VALUES ('v','lena',?,'Film','k')", args: [id] });
    await client.execute({ sql: "INSERT INTO study_program_fach (id,user_id,program_id,subject_id,code) VALUES ('f','lena','p',?,'ELT')", args: [id] });
    expect(await run(subjects.remove, { id })).toEqual({ ok: true, released: 1 });
    expect(await rows("SELECT name FROM subject")).toEqual([{ name: "Leer" }]);
    for (const t of ["document", "course_video", "study_program_fach"]) expect(await rows(`SELECT subject_id FROM ${t}`)).toEqual([{ subject_id: null }]);
  });

  test("personne ne supprime le dossier d'un autre", async () => {
    const [{ id }] = (await rows("SELECT id FROM subject WHERE name='Leer'")) as { id: string }[];
    user = "jonas";
    await run(subjects.remove, { id });
    user = "lena";
    expect(await rows("SELECT name FROM subject")).toEqual([{ name: "Leer" }]);
  });
});
