import { spreadWords, type ConteLine, type ConteTiming } from "./conte";
import { freeVoiceLanguages, PIPER_VOICES, speakFree } from "./free-voice";
import { alignmentToWords } from "./video-script";

/**
 * La voix des vidéos conte : Victoria (ElevenLabs), choisie à l'oreille par le
 * fondateur le 26 déc. 2026. La voix libre Piper sonnait « trop IA ».
 *
 * Avec une clé ElevenLabs, c'est Victoria ou rien : si le service refuse, la
 * vidéo échoue, elle ne change pas de voix en silence. Sans clé (ou avec
 * STORY_VOICE=piper), la voix libre du serveur parle.
 */
const VICTORIA = "WeAAwKYcS06VmXw086yZ";
const MODEL = "eleven_v4";

type Env = Record<string, string | undefined>;

export const victoriaReady = (env: Env = process.env): boolean => Boolean(env.ELEVENLABS_API_KEY?.trim()) && env.STORY_VOICE?.trim().toLowerCase() !== "piper";

/** Les langues proposées à l'écoute. Vide : pas de vidéo conte sur ce serveur. */
export const storyVoiceLanguages = (env: Env = process.env): string[] => (victoriaReady(env) ? Object.keys(PIPER_VOICES) : freeVoiceLanguages(env));

/** `VIDEO_STORY=off` rend l'ancien lecteur. */
export const storyVideoReady = (env: Env = process.env): boolean => env.VIDEO_STORY?.trim().toLowerCase() !== "off" && storyVoiceLanguages(env).length > 0;

type Alignment = Parameters<typeof alignmentToWords>[0];

/** Range les mots horodatés dans leurs phrases. Le texte envoyé est lu tel quel : les mots se comptent. */
export function timeLines(lines: ConteLine[], alignment: Alignment): ConteTiming[] {
  const counts = lines.map((l) => l.text.split(/\s+/).filter(Boolean).length);
  const total = counts.reduce((a, b) => a + b, 0);
  let words = alignmentToWords(alignment);
  const end = words[words.length - 1]?.endMs;
  if (!end) throw new Error("voix conte : aucun instant reçu");
  // Un découpage inattendu : les mots sont répartis sur la durée, plutôt que de perdre la vidéo.
  if (words.length !== total) words = spreadWords(lines.map((l) => l.text).join(" "), 0, end);
  let k = 0;
  return lines.flatMap((l, i) => {
    const mine = words.slice(k, (k += counts[i]!));
    return mine.length ? [{ scene: l.scene, line: l.line, startMs: mine[0]!.startMs, endMs: mine[mine.length - 1]!.endMs, words: mine }] : [];
  });
}

/** Tout le conte en UNE demande : la voix garde son élan d'une phrase à l'autre. */
async function speakVictoria(lines: ConteLine[], language: string): Promise<{ audio: Uint8Array; timing: ConteTiming[] }> {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${process.env.STORY_VOICE_ID?.trim() || VICTORIA}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY!, "content-type": "application/json" },
    body: JSON.stringify({ text: lines.map((l) => l.text).join("\n\n"), model_id: MODEL, language_code: language }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status} ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { audio_base64: string; alignment: Alignment };
  return { audio: new Uint8Array(Buffer.from(data.audio_base64, "base64")), timing: timeLines(lines, data.alignment) };
}

/** Dit le conte. `voice` est rangé avec la vidéo : la voix libre française doit citer sa source, pas Victoria. */
export async function speakStory(lines: ConteLine[], language: string): Promise<{ audio: Uint8Array; timing: ConteTiming[]; voice: "victoria" | "piper" }> {
  return victoriaReady() ? { ...(await speakVictoria(lines, language)), voice: "victoria" } : { ...(await speakFree(lines, language)), voice: "piper" };
}
