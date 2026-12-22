/**
 * Cree les trois tables du programme guide jusqu'aux Klausuren
 * (packages/web/src/api/lib/klausur-plan.ts), sans drizzle-kit :
 *
 *   study_program        les reglages : premier jour, blocs par jour, creneaux
 *   study_program_fach   les matieres ecrites par l'etudiant, avec chapitres
 *   study_program_done   les blocs coches
 *
 * Lancable depuis N'IMPORTE QUEL dossier du depot : le script remonte
 * lui-meme jusqu'au .env de la racine.
 *
 *     node C:\dev\tred-rdm\aerostudy-ai\migre-programme-klausuren.mjs
 *
 * Idempotent : une table deja presente est laissee telle quelle. Tant qu'il
 * n'a pas tourne, l'app reste debout — la page du programme repond qu'il n'y
 * en a pas encore, le reste de TRED ne bouge pas.
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Remonte depuis ce fichier jusqu'au premier .env trouve. */
function trouverEnv() {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    const candidat = join(dir, ".env");
    if (existsSync(candidat)) return candidat;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

// Deux sources, dans cet ordre : le .env du depot quand il existe (la machine
// du fondateur), sinon les variables du processus (Railway, ou un
// preDeployCommand les fournit deja). Aucune valeur n'est affichee.
const chemin = trouverEnv();
let env;
if (chemin) {
  console.log("  .env lu depuis " + chemin);
  env = Object.fromEntries(
    readFileSync(chemin, "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z_][A-Z0-9_]*=/.test(l))
      .map((l) => {
        const i = l.indexOf("=");
        return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
      }),
  );
} else if (process.env.DATABASE_URL) {
  console.log("  pas de .env : variables du processus (Railway)");
  env = process.env;
} else {
  console.error("\n  x  Ni .env ni DATABASE_URL dans l'environnement.\n");
  process.exit(1);
}

const url = (env.DATABASE_URL ?? "").replace(/^libsql:\/\//, "https://").replace(/\/$/, "");
const token = env.DATABASE_AUTH_TOKEN ?? "";

if (!url) {
  console.error("  x  DATABASE_URL absent du .env");
  process.exit(1);
}

async function pipeline(sqls) {
  const requests = [...sqls.map((sql) => ({ type: "execute", stmt: { sql } })), { type: "close" }];
  const res = await fetch(`${url}/v2/pipeline`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ requests }),
  }).catch((e) => {
    console.error("  x  Reseau : " + e.message);
    process.exit(1);
  });
  if (!res.ok) {
    console.error(`  x  Turso a repondu ${res.status}`);
    console.error((await res.text()).slice(0, 400));
    process.exit(1);
  }
  const body = await res.json();
  const failed = (body.results ?? []).filter((r) => r.type === "error");
  if (failed.length > 0) {
    for (const f of failed) console.error("  x  " + (f.error?.message ?? "erreur"));
    process.exit(1);
  }
  return body.results;
}

// Les dates sont du TEXTE « AAAA-MM-JJ » : on compare des jours, jamais des
// instants, donc aucun fuseau ne s'en mele. `chapters` et `slots` sont du JSON
// — ce sont des listes que seul le client compose, jamais interrogees en SQL.
const INSTRUCTIONS = [
  `CREATE TABLE IF NOT EXISTS study_program (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    start_date TEXT NOT NULL,
    blocks_per_day INTEGER NOT NULL DEFAULT 3,
    days_per_week INTEGER NOT NULL DEFAULT 6,
    slots TEXT NOT NULL DEFAULT '["08:30","11:15","15:00"]',
    rest TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS study_program_user_idx ON study_program (user_id)`,

  `CREATE TABLE IF NOT EXISTS study_program_fach (
    id TEXT PRIMARY KEY NOT NULL,
    program_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    subject_id TEXT,
    code TEXT NOT NULL,
    name TEXT NOT NULL,
    exam_date TEXT NOT NULL,
    chapters TEXT NOT NULL DEFAULT '[]',
    position INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS study_program_fach_program_idx ON study_program_fach (program_id, position)`,
  `CREATE INDEX IF NOT EXISTS study_program_fach_user_idx ON study_program_fach (user_id)`,

  // Cle primaire composite : cocher deux fois le meme bloc ne fait qu'une ligne.
  `CREATE TABLE IF NOT EXISTS study_program_done (
    program_id TEXT NOT NULL,
    block_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    done_at INTEGER NOT NULL,
    PRIMARY KEY (program_id, block_id)
  )`,
  `CREATE INDEX IF NOT EXISTS study_program_done_user_idx ON study_program_done (user_id)`,
];

const avant = await pipeline([
  `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('study_program','study_program_fach','study_program_done')`,
]);
const deja = (avant[0]?.response?.result?.rows ?? []).length;

await pipeline(INSTRUCTIONS);

const apres = await pipeline([
  `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('study_program','study_program_fach','study_program_done')`,
]);
const total = (apres[0]?.response?.result?.rows ?? []).length;

console.log("");
console.log(`  ok  ${total}/3 tables en place` + (deja === 3 ? " (elles existaient deja)" : deja > 0 ? ` (${3 - deja} creee(s))` : " (creees)"));
console.log("");
console.log("  Ensuite : redeploie, puis ouvre /programme.");
console.log("");
