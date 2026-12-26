import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spreadWords, type ConteLine, type ConteTiming } from "./conte";
import { discard, envMs, runPython, workDir } from "./video-engine";

/**
 * La voix GRATUITE des vidéos conte : Piper, un programme libre qui tourne sur
 * notre serveur. Aucun texte ne part chez un tiers, aucune facture.
 *
 * Seules des voix dont la licence permet un usage commercial sont ici (fiches
 * MODEL_CARD lues le 26 déc. 2026 ; voir video-engine/VOICES.md). Pas de voix
 * libre et simple à installer pour hi, bn, ja et zh ; l'arabe écrit sans
 * voyelles est mal lu par la voix essayée. Pour ces langues, l'interface ne les
 * propose pas à l'écoute, mais les écrits existent dans les douze langues.
 *
 * Piper est sous GPL-3.0 : il est lancé comme programme séparé, jamais
 * mélangé au code de TRED.
 */
export const PIPER_VOICES: Record<string, string> = {
  de: "de_DE-thorsten-medium",
  fr: "fr_FR-siwis-medium",
  en: "en_US-ljspeech-high",
  es: "es_ES-davefx-medium",
  it: "it_IT-paola-medium",
  pt: "pt_BR-faber-medium",
  ru: "ru_RU-dmitri-medium",
};

const SCRIPT = join(fileURLToPath(new URL("../video-engine/", import.meta.url).href), "speak_piper.py");
const IMAGE_PYTHON = "/opt/piper/bin/python";
const IMAGE_VOICES = "/opt/piper/voices";

type Env = Record<string, string | undefined>;

const piperPython = (env: Env) => env.PIPER_PYTHON?.trim() || (existsSync(IMAGE_PYTHON) ? IMAGE_PYTHON : null);
const voicesDir = (env: Env) => env.PIPER_VOICES_DIR?.trim() || IMAGE_VOICES;

/** Les langues que TRED sait dire gratuitement sur CE serveur. Vide : Piper n'est pas installé. */
export function freeVoiceLanguages(env: Env = process.env): string[] {
  if (!piperPython(env)) return [];
  return Object.keys(PIPER_VOICES).filter((lang) => existsSync(join(voicesDir(env), `${PIPER_VOICES[lang]}.onnx`)));
}

/** Le style conte est actif dès que la voix gratuite est installée. `VIDEO_STORY=off` rend l'ancien lecteur. */
export const storyVideoReady = (env: Env = process.env): boolean => env.VIDEO_STORY?.trim().toLowerCase() !== "off" && freeVoiceLanguages(env).length > 0;

/**
 * Les mots que Piper prononce mal, réécrits pour l'oreille seulement : l'écran
 * garde le texte. « la vis » se disait « la vi » (mesuré le 26 déc. 2026).
 */
const RESPELL: Record<string, [RegExp, string][]> = {
  fr: [[/(?<![\p{L}-])(tourne)?vis(?![\p{L}-])/giu, "$1visse"]],
};
export const spoken = (text: string, language: string): string => (RESPELL[language] ?? []).reduce((s, [bad, good]) => s.replace(bad, good), text);

/** Les instants rendus par speak_piper.py, lus strictement. */
export function parseSegments(result: Record<string, unknown> | null, lines: ConteLine[]): ConteTiming[] | null {
  if (result?.ok !== true || !Array.isArray(result.segments) || result.segments.length !== lines.length) return null;
  const out: ConteTiming[] = [];
  let last = 0;
  for (const [i, seg] of (result.segments as unknown[]).entries()) {
    const { start_ms: a, end_ms: b } = (seg ?? {}) as { start_ms?: unknown; end_ms?: unknown };
    if (typeof a !== "number" || typeof b !== "number" || !(a >= last) || !(b > a)) return null;
    last = b;
    const l = lines[i]!;
    out.push({ scene: l.scene, line: l.line, startMs: Math.round(a), endMs: Math.round(b), words: spreadWords(l.text, a, b) });
  }
  return out;
}

/** Dit les phrases, l'une après l'autre, dans un seul MP3. Lève en cas d'échec. */
export async function speakFree(lines: ConteLine[], language: string): Promise<{ audio: Uint8Array; timing: ConteTiming[] }> {
  const python = piperPython(process.env);
  const voice = PIPER_VOICES[language];
  if (!python || !voice) throw new Error(`voix gratuite : rien pour « ${language} »`);
  const dir = workDir();
  try {
    const out = join(dir, "voice.mp3");
    const run = await runPython(python, SCRIPT, ["--model", join(voicesDir(process.env), `${voice}.onnx`), "--out", out], {
      cwd: dir,
      stdin: JSON.stringify({ segments: lines.map((l) => ({ text: spoken(l.text, language), gap_ms: l.gapMs })) }),
      timeoutMs: envMs("VIDEO_VOICE_TIMEOUT_MS", 180_000, 600_000),
    });
    const timing = parseSegments(run.result, lines);
    if (!timing || !existsSync(out)) throw new Error(`voix gratuite : ${run.timedOut ? "délai dépassé" : `${String(run.result?.error ?? "aucune réponse")} ${String(run.result?.detail ?? "").slice(0, 200)}`}`);
    return { audio: new Uint8Array(readFileSync(out)), timing };
  } finally {
    discard(dir);
  }
}
