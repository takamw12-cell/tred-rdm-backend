import type { HandNote } from "./types";

/*
  Les notes manuscrites vivent sur l'appareil, comme dans 9/9 (table Dexie `handnotes`) : IndexedDB, une base
  « tred-handnotes », une note par carte et par compte (clé `<compte>:card:<id>`). Aucune table serveur, donc
  aucune migration. Sans IndexedDB (navigation privée stricte), la note s'affiche quand même, sans être gardée.
*/

const DB = "tred-handnotes";
const STORE = "notes";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export const noteKey = (userId: string, cardId: string) => `${userId}:card:${cardId}`;

export async function loadHandNote(key: string): Promise<HandNote | null> {
  try {
    return ((await run("readonly", (s) => s.get(key))) as HandNote | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function saveHandNoteLocal(key: string, note: HandNote): Promise<void> {
  try {
    await run("readwrite", (s) => s.put(note, key));
  } catch {
    // Pas de stockage : la note reste affichée pour cette ouverture.
  }
}

/** Graine du tracé (jamais nulle : roughjs tirerait alors au hasard à chaque affichage). */
export function newSeed(): number {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return ((value[0] ?? 1) % 2_000_000_000) + 1;
}
