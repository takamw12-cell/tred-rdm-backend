import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildContePrompt, checkConte, cleanSvg, conteLines, conteSchema, spreadWords, type ConteScript } from "../src/api/lib/conte";
import { freeVoiceLanguages, parseSegments, PIPER_VOICES, spoken } from "../src/api/lib/free-voice";
import { storyVideoReady, storyVoiceLanguages, timeLines, victoriaReady } from "../src/api/lib/story-voice";
import { LANGUAGES } from "../src/api/lib/languages";
import { videoRequestSchema, type VideoSource } from "../src/api/lib/video-script";
import { initialLanguages } from "../src/web/lib/explainer-video";
import { mathHtml } from "../src/web/video/conte-stage";

const SOURCES: VideoSource[] = [{ title: "Skript Schrauben", content: "Durch das Anziehen der Schraube wird die Schraube um fS gedehnt und der Flansch zusammengedrückt. cS = FV / fS. Anziehmoment 45 Nm." }];
const BOX = '<rect x="10" y="10" width="180" height="180" fill="#f2a33a" stroke="#1c2530" stroke-width="5"/>';
const scene = (lines: string[], extra: Partial<ConteScript["scenes"][number]> = {}): ConteScript["scenes"][number] => ({
  lines,
  leo: "calm",
  mia: "point",
  items: [{ object: "boite", slot: "center", motion: "none", at: { line: 0, word: "" }, until: null }],
  bubble: null,
  formula: null,
  note: { title: "Vorspannkraft", quote: "", own: "Die Schraube zieht.", source: 1, at: { line: 0, word: "" } },
  ...extra,
});
const film = (extra: Partial<ConteScript["scenes"][number]> = {}): ConteScript => ({
  title: "Warum anziehen?",
  objects: [{ name: "boite", svg: BOX }],
  scenes: [
    scene(["Léo pose un sandwich sur son vélo.", "Au premier virage, tout glisse."], { note: { title: "Montage", quote: "wird die Schraube um fS gedehnt", own: "", source: 1, at: { line: 1, word: "virage" } } }),
    scene(["Mia passe un élastique autour du pain.", "Plus rien ne bouge."], extra),
    scene(["La vis fait la même chose.", "Elle tient tout ensemble."]),
  ],
  trap: ["Schraube: gedehnt"],
});
const ok = (r: ReturnType<typeof checkConte>) => {
  if (!r.ok) throw new Error(r.reason);
  return r.film;
};

describe("cleanSvg : le dessin du modèle ne peut rien exécuter", () => {
  test("un dessin normal passe, à l'identique ou presque", () => {
    expect(cleanSvg(`<g stroke="#1c2530" stroke-linecap="round">${BOX}<path d="M10 10 L20 20 Z" transform="rotate(5 100 100)"/></g>`)).toContain('transform="rotate(5 100 100)"');
    expect(cleanSvg(`<svg viewBox="0 0 200 200">${BOX}</svg>`)).toBe(BOX);
    expect(cleanSvg('<circle r="5"/><text x="5" y="5" font-size="30">F</text>')).toContain(">F</text>");
  });
  test.each([
    `<script>alert(1)</script>${BOX}`,
    `${BOX}<foreignObject><p>x</p></foreignObject>`,
    `<image href="https://mal.test/x.png"/>${BOX}`,
    `<a href="javascript:alert(1)">${BOX}</a>`,
    `<style>*{display:none}</style>${BOX}`,
    `<g>${BOX}`,
    `${BOX}</g>`,
    `<rect x="1" onload="a>b"/>${BOX}`,
    `<!-- x --><rect x="1"/>`,
    "<g></g>",
    "",
    BOX.repeat(200),
  ])("refusé : %s", (svg) => {
    expect(cleanSvg(svg)).toBeNull();
  });
  test("un attribut dangereux disparaît, le trait reste", () => {
    for (const bad of ['onclick="alert(1)"', 'style="fill:url(http://x)"', 'fill="url(#a)"', 'id="stage"', 'class="x"', 'xlink:href="#a"', 'constructor="1"', "onload='x'"]) {
      expect(cleanSvg(`<rect ${bad} width="5"/>`)).toBe('<rect width="5"/>');
    }
  });
});

describe("checkConte : rien d'inventé", () => {
  test("citation vraie gardée, citation inventée retirée", () => {
    const f = ok(checkConte(film({ note: { title: "Setzen", quote: "die Schraube verliert die Hälfte ihrer Kraft", own: "Brot wird flach.", source: 1, at: { line: 0, word: "élastique" } } }), SOURCES));
    expect(f.scenes[0]!.note).toMatchObject({ quote: "wird die Schraube um fS gedehnt", source: "Skript Schrauben", at: { line: 1, word: "virage" } });
    expect(f.scenes[1]!.note).toMatchObject({ quote: "", own: "Brot wird flach." });
  });
  test("un nombre absent du cours fait tomber la phrase, un nombre du cours reste", () => {
    const r = checkConte(film({ lines: ["Mia serre avec 45 newtons mètres.", "La vis tient 9000 newtons.", "Plus rien ne bouge."], items: [{ object: "boite", slot: "left", motion: "shake", at: { line: 2, word: "bouge" }, until: { line: 1, word: "vis" } }] }), SOURCES);
    const s = ok(r).scenes[1]!;
    expect(s.lines).toEqual(["Mia serre avec 45 newtons mètres.", "Plus rien ne bouge."]);
    // La troisième phrase est devenue la deuxième : le dessin la suit ; un départ sur la phrase retirée est oublié.
    expect(s.items[0]).toMatchObject({ at: { line: 1, word: "bouge" }, until: null });
    expect(r.removed.join()).toContain("nombre absent du cours");
    expect(r.removed.join()).not.toContain("9000");
  });
  test("formule : seulement celles du cours", () => {
    const at = { line: 0, word: "" };
    expect(ok(checkConte(film({ formula: { text: "c_S = F_V / f_S", at } }), SOURCES)).scenes[1]!.formula?.text).toBe("c_S = F_V / f_S");
    expect(ok(checkConte(film({ formula: { text: "c_S = 2 F_V / f_S", at } }), SOURCES)).scenes[1]!.formula).toBeNull();
  });
  test("refusé : hors sujet, sans rien du cours, sans dessin, histoire à trous", () => {
    expect(checkConte({ ...film(), scenes: [], objects: [] }, SOURCES)).toMatchObject({ ok: false, reason: "too_short" });
    const none = film();
    none.scenes[0]!.note.quote = "";
    expect(checkConte(none, SOURCES)).toMatchObject({ ok: false, reason: "nothing_proven" });
    expect(checkConte({ ...film(), objects: [{ name: "boite", svg: "<script/>" }] }, SOURCES)).toMatchObject({ ok: false, reason: "no_drawing" });
    expect(checkConte(film({ lines: ["Il y a 11 vis.", "Il y a 12 vis.", "Il y a 13 vis.", "Mia rit."] }), SOURCES)).toMatchObject({ ok: false });
  });
});

describe("voix : phrases et mots", () => {
  test("les silences et les phrases, dans l'ordre", () => {
    expect(conteLines(ok(checkConte(film(), SOURCES))).map((l) => [l.scene, l.line, l.gapMs])).toEqual([[0, 0, 300], [0, 1, 280], [1, 0, 600], [1, 1, 280], [2, 0, 600], [2, 1, 280]]);
  });
  test("les mots remplissent la phrase, dans l'ordre, avec une pause après la virgule", () => {
    const w = spreadWords("Au virage, tout glisse.", 1000, 3000);
    expect(w.map((x) => x.text)).toEqual(["Au", "virage,", "tout", "glisse."]);
    expect(w[0]!.startMs).toBe(1000);
    expect(w.at(-1)!.endMs).toBe(3000);
    expect(w[2]!.startMs - w[1]!.endMs).toBeGreaterThan(100);
    for (let i = 1; i < w.length; i++) expect(w[i]!.startMs).toBeGreaterThanOrEqual(w[i - 1]!.endMs);
  });
  test("« vis » se prononce « visse » en français, et rien d'autre ne change", () => {
    expect(spoken("La vis et le tournevis, face aux vis.", "fr")).toBe("La visse et le tournevisse, face aux visse.");
    expect(spoken("Un vis-à-vis visible, il visait.", "fr")).toBe("Un vis-à-vis visible, il visait.");
    expect(spoken("Die Schraube (vis)", "de")).toBe("Die Schraube (vis)");
  });
  test("une réponse abîmée du programme de voix est refusée", () => {
    const lines = conteLines(ok(checkConte(film(), SOURCES))).slice(0, 2);
    const good = [{ start_ms: 300, end_ms: 900 }, { start_ms: 1100, end_ms: 2000 }];
    expect(parseSegments({ ok: true, segments: good }, lines)?.[1]).toMatchObject({ scene: 0, line: 1, startMs: 1100, endMs: 2000 });
    for (const segments of [good.slice(1), [good[1], good[0]], [good[0], { start_ms: 1100 }], "x"]) expect(parseSegments({ ok: true, segments }, lines)).toBeNull();
    expect(parseSegments(null, lines)).toBeNull();
  });
  test("Victoria parle dès qu'une clé est là, sauf si STORY_VOICE=piper", () => {
    expect(victoriaReady({ ELEVENLABS_API_KEY: "k" })).toBe(true);
    expect(storyVoiceLanguages({ ELEVENLABS_API_KEY: "k" })).toContain("fr");
    expect(victoriaReady({ ELEVENLABS_API_KEY: "k", STORY_VOICE: "piper" })).toBe(false);
    expect(victoriaReady({})).toBe(false);
    expect(storyVideoReady({ ELEVENLABS_API_KEY: "k", VIDEO_STORY: "off" })).toBe(false);
  });
  test("chaque mot de Victoria va dans sa phrase, à son instant mesuré", () => {
    const lines = [{ scene: 0, line: 0, text: "La vis tient.", gapMs: 0 }, { scene: 1, line: 0, text: "Q = 20 W !", gapMs: 0 }];
    const characters = [...lines.map((l) => l.text).join("\n\n")];
    const at = { characters, character_start_times_seconds: characters.map((_, i) => i / 10), character_end_times_seconds: characters.map((_, i) => (i + 1) / 10) };
    const timing = timeLines(lines, at);
    expect(timing.map((l) => [l.scene, l.words.map((w) => w.text).join(" "), l.startMs, l.endMs])).toEqual([[0, "La vis tient.", 0, 1300], [1, "Q = 20 W !", 1500, 2500]]);
    // Découpage inattendu : toutes les phrases gardent leurs mots, dans la durée reçue.
    const odd = timeLines(lines, { characters: ["x"], character_start_times_seconds: [0], character_end_times_seconds: [3] });
    expect(odd.map((l) => l.words.length)).toEqual([3, 5]);
    expect(odd[1]!.endMs).toBe(3000);
    expect(() => timeLines(lines, { characters: [], character_start_times_seconds: [], character_end_times_seconds: [] })).toThrow();
  });
  test("sans Piper, ou avec VIDEO_STORY=off, rien ne change", () => {
    expect(freeVoiceLanguages({ PIPER_PYTHON: "python", PIPER_VOICES_DIR: "/nulle/part" })).toEqual([]);
    expect(storyVideoReady({ VIDEO_STORY: "off", PIPER_PYTHON: "python" })).toBe(false);
  });
  test("chaque voix a son fichier et sa configuration, avec empreinte, et une licence écrite", () => {
    const dir = join(import.meta.dir, "../src/api/video-engine");
    const sums = readFileSync(join(dir, "piper-voices.sha256"), "utf8").trim().split(/\r?\n/);
    expect(sums).toHaveLength(Object.keys(PIPER_VOICES).length * 2);
    for (const voice of Object.values(PIPER_VOICES)) for (const ext of [".onnx", ".onnx.json"]) expect(sums.some((l) => /^[0-9a-f]{64} {2}/.test(l) && l.endsWith(`/${voice}${ext}`))).toBe(true);
    const credits = readFileSync(join(dir, "VOICES.md"), "utf8");
    for (const [lang, voice] of Object.entries(PIPER_VOICES)) expect(credits).toContain(`| ${lang} | ${voice.split("-")[1]} (`);
  });
});

describe("deux langues, choisies séparément", () => {
  test("la consigne porte la voix et les écrits", () => {
    const { system, prompt } = buildContePrompt({ voice: LANGUAGES.fr!, text: LANGUAGES.de!, sources: SOURCES, question: "Pourquoi ?", answer: "" });
    expect(system).toMatch(/La VOIX .*Französisch/);
    expect(system).toMatch(/Les ÉCRITS .*Deutsch/);
    expect(prompt).toContain("[S1] Skript Schrauben");
  });
  test("la demande accepte une langue d'écrits, facultative", () => {
    expect(videoRequestSchema.parse({ language: "fr", textLanguage: "de" }).textLanguage).toBe("de");
    expect(videoRequestSchema.safeParse({ language: "fr" }).success).toBe(true);
  });
  test("le dernier choix revient ; une voix absente du serveur est remplacée", () => {
    expect(initialLanguages("fr", ["de", "fr"], null)).toEqual({ voice: "fr", text: "fr" });
    expect(initialLanguages("fr", ["de", "fr"], '{"voice":"fr","text":"de"}')).toEqual({ voice: "fr", text: "de" });
    expect(initialLanguages("hi", ["de", "fr"], "{abîmé")).toEqual({ voice: "de", text: "hi" });
    expect(initialLanguages("de", ["de"], '{"voice":"fr","text":"<b>"}')).toEqual({ voice: "de", text: "de" });
    expect(initialLanguages("de", ["de"], "null")).toEqual({ voice: "de", text: "de" });
  });
});

test("les textes de la scène sont échappés, les indices écrits", () => {
  expect(mathHtml("c_S = F_V / f_S")).toBe("<i>c</i><sub>S</sub> = <i>F</i><sub>V</sub> / <i>f</i><sub>S</sub>");
  expect(mathHtml("x^2 und F_{ges}")).toBe("<i>x</i><sup>2</sup> und <i>F</i><sub>ges</sub>");
  expect(mathHtml('<img src=x onerror="a">_b')).not.toContain("<img");
});

test("le schéma accepte un film", () => {
  expect(conteSchema.safeParse(film()).success).toBe(true);
});
