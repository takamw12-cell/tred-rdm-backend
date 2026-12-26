import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { call } from "@orpc/server";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";
import * as schema from "../src/api/database/schema";

/**
 * Le programme proposé, de la lecture des cours à l'enregistrement, sur une
 * base SQLite temporaire (jamais celle du .env : le module de base est
 * remplacé avant tout import de la route).
 */
let client: Client;
let dir: string;
let user = "lena";
// biome-ignore lint/suspicious/noExplicitAny: la route est importée après les remplacements
let programme: any;

const ddl = (t: SQLiteTable) => {
  const c = getTableConfig(t);
  return `CREATE TABLE "${c.name}" (${c.columns.map((k) => `"${k.name}" ${k.getSQLType()}${k.primary ? " PRIMARY KEY" : ""}`).join(", ")})`;
};
const run = (p: unknown, input?: unknown) => call(p as never, input as never, { context: { headers: new Headers() } as never });

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "tred-programme-"));
  client = createClient({ url: `file:${join(dir, "t.db").replaceAll("\\", "/")}` });
  for (const t of [schema.document, schema.subject, schema.studyProgram, schema.studyProgramFach, schema.studyProgramDone]) await client.execute(ddl(t));
  const db = drizzle(client, { schema });
  const { base } = await import("../src/api/__core/app");
  mock.module("../src/api/database", () => ({ db }));
  mock.module("../src/api/middleware/auth", () => ({ authed: base.use(({ next }) => next({ context: { user: { id: user } } })) }));
  ({ programme } = await import("../src/api/routes/programme"));

  const subject = (id: string, uid: string, name: string, position: number) => client.execute({ sql: "INSERT INTO subject (id,user_id,semester_id,name,position) VALUES (?,?,'s',?,?)", args: [id, uid, name, position] });
  const doc = (id: string, uid: string, sid: string, title: string, kind: string, text: string, pages: number) =>
    client.execute({ sql: "INSERT INTO document (id,user_id,subject_id,title,kind,text_content,page_count) VALUES (?,?,?,?,?,?,?)", args: [id, uid, sid, title, kind, text, pages] });
  await subject("tm3", "lena", "TM3 – Technische Mechanik 3", 0);
  await subject("skript", "lena", "Mathe", 1);
  await subject("fremd", "jonas", "Physik", 0);
  await doc("d1", "lena", "tm3", "TM3_KAP_02_Vers_2.2", "vorlesung", "[[SEITE 1]]\nTechnische Mechanik\n02. Kinetik des Massenpunktes", 35);
  await doc("d2", "lena", "tm3", "TM3_KAP_01_Vers_2.1", "vorlesung", "[[SEITE 1]]\nTechnische Mechanik\n01. Kinematik des Massenpunktes", 21);
  await doc("d3", "lena", "tm3", "Klausur 2023", "klausur", "Aufgabe 1", 4);
  await doc("d4", "lena", "skript", "Skript", "vorlesung", "[[SEITE 1]]\n1 Folgen und Reihen\n[[SEITE 30]]\n2 Integrale\n[[SEITE 60]]\n3 Vektoren", 80);
  await client.execute("INSERT INTO document (id,user_id,subject_id,title,kind,text_content,page_count) VALUES ('d6','neu',NULL,'cours-waerme.txt','other','Wärme',1)");
  await doc("d7", "lena", "tm3", "Notizen", "other", "Notizen", 3);
  await doc("d5", "jonas", "fremd", "01 Optik", "vorlesung", "Optik", 10);
});
afterAll(() => {
  client.close();
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // Windows garde parfois le fichier ouvert : dossier temporaire, sans conséquence.
  }
});

describe("programme proposé", () => {
  test("lit les cours de l'étudiante, dans l'ordre, et jamais ceux d'un autre", async () => {
    user = "lena";
    const s = (await run(programme.suggest)) as { subjectId: string; code: string; chapters: { title: string }[] }[];
    expect(s.map((x) => [x.subjectId, x.code, x.chapters.map((c) => c.title)])).toEqual([
      ["tm3", "TM3", ["Kinematik des Massenpunktes", "Kinetik des Massenpunktes"]],
      ["skript", "Mathe", ["Folgen und Reihen", "Integrale", "Vektoren"]],
    ]);
  });

  const fach = (subjectId: string, code: string) => ({ subjectId, code, name: code, examDate: "2027-02-10", chapters: [{ title: "Kinematik", blocks: 2 }] });

  test("refuse la matière d'un autre compte, sans rien écrire", async () => {
    user = "lena";
    expect(run(programme.adopt, { startDate: "2027-01-04", blocksPerDay: 2, faecher: [fach("fremd", "PH")] })).rejects.toThrow("unknown_subject");
    expect((await client.execute("SELECT count(*) n FROM study_program")).rows[0]!.n).toBe(0);
  });

  test("enregistre, calcule le calendrier, et n'ajoute pas deux fois la même matière", async () => {
    user = "lena";
    const input = { startDate: "2027-01-04", blocksPerDay: 2, faecher: [fach("tm3", "TM3")] };
    expect(await run(programme.adopt, input)).toMatchObject({ added: 1 });
    expect(await run(programme.adopt, input)).toMatchObject({ added: 0 });
    const mine = (await run(programme.mine)) as { faecher: { code: string }[]; jours: { date: string; blocs: unknown[] }[] };
    expect(mine.faecher.map((f) => f.code)).toEqual(["TM3"]);
    expect(mine.jours.find((j) => j.date === "2027-01-04")!.blocs).toHaveLength(2);
    const reste = (await run(programme.suggest)) as { subjectId: string }[];
    expect(reste.map((x) => x.subjectId)).toEqual(["skript"]);
  });

  test("un cours pas encore rangé donne quand même un programme", async () => {
    user = "neu";
    const s = (await run(programme.suggest)) as { subjectId: string; chapters: unknown[] }[];
    expect(s.map((x) => [x.subjectId, x.chapters.length])).toEqual([["none", 1]]);
    expect(await run(programme.adopt, { startDate: "2027-01-04", blocksPerDay: 1, faecher: [fach("none", "Wärme")] })).toMatchObject({ added: 1 });
    expect((await client.execute("SELECT subject_id s, name FROM study_program_fach WHERE user_id='neu'")).rows[0]).toMatchObject({ s: null, name: "Wärme" });
    expect(await run(programme.suggest)).toEqual([]);
  });

  test("supprimer le programme : tout s'efface pour elle, rien pour un autre, et ses cours restent", async () => {
    const entree = (uid: string) => {
      user = uid;
      return run(programme.adopt, { startDate: "2027-01-04", blocksPerDay: 2, faecher: [{ subjectId: "none", code: "Test", name: "Test", examDate: "2027-02-10", chapters: [{ title: "A", blocks: 1 }] }] });
    };
    await entree("neu");
    await entree("lena");
    await run(programme.toggle, { blockId: "x#1", done: true });
    const cours = (await client.execute("SELECT count(*) n FROM document")).rows[0]!.n;
    await run(programme.remove);
    expect(((await run(programme.mine)) as { programme: unknown }).programme).toBeNull();
    expect((await client.execute("SELECT count(*) n FROM study_program_done WHERE user_id='lena'")).rows[0]!.n).toBe(0);
    expect((await client.execute("SELECT count(*) n FROM document")).rows[0]!.n).toBe(cours);
    user = "neu";
    const autre = (await run(programme.mine)) as { programme: unknown; faecher: unknown[] };
    expect(autre.programme).not.toBeNull();
    expect(autre.faecher.length).toBeGreaterThan(0);
    user = "lena";
  });
});
