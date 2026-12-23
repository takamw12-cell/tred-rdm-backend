/** Règles pures des vidéos de cours (testées sans base : tests/import-9sur9.test.ts). */

/** Les formats acceptés : ceux que tous les navigateurs lisent sans greffon. */
export const VIDEO_MIME: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", m4v: "video/mp4", mov: "video/quicktime" };

/** Sous la limite du corps de requête de Bun (128 Mo par défaut, src/__server.ts). */
export const MAX_VIDEO_BYTES = 120 * 1024 * 1024;

/** Le type réel, lu dans les octets : MP4/MOV (« ftyp » en position 4) ou WebM (EBML). */
export function looksLikeVideo(bytes: Uint8Array): "mp4" | "webm" | null {
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) return "mp4";
  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "webm";
  return null;
}

/**
 * Le titre lisible d'un fichier vidéo de 9/9 : `tm3-3__2-uebung-teil-1.mp4`
 * → chapitre `tm3-3`, rang 2, titre « Übung Teil 1 ».
 */
export function parseNeufVideoName(name: string): { chapterId: string; position: number; title: string } | null {
  const m = /^([a-z0-9-]+)__(\d+)-(.+)\.(mp4|webm|m4v|mov)$/i.exec(name);
  if (!m) return null;
  const words = m[3]!
    .split("-")
    .filter(Boolean)
    .map((w) => {
      const lower = w.toLowerCase();
      if (lower === "uebung") return "Übung";
      if (lower === "uebungen") return "Übungen";
      return /^\d/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1);
    });
  return { chapterId: m[1]!.toLowerCase(), position: Number(m[2]), title: words.join(" ").slice(0, 200) || name };
}
