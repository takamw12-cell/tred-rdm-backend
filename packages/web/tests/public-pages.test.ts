import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { absoluteClaims } from "../src/api/lib/ad-claims";
import { de } from "../src/web/data/seo/de";
import { en } from "../src/web/data/seo/en";
import { es } from "../src/web/data/seo/es";
import { fr } from "../src/web/data/seo/fr";
import { HOME_PATHS, TOPIC_IDS, TOPIC_LANGS, TOPICS } from "../src/web/data/seo/routes";
import { EXERCISES } from "../src/web/data/seo/exercises";
import { type Beam, beamReactions, sectionForces, studyLoad, supports } from "../src/web/lib/beam-reactions";
import { glue } from "../src/web/data/seo/glue";
import { crossSection } from "../src/web/lib/cross-section";
// @ts-expect-error — script .mjs du build, sans déclaration de types
import { assemble, hideShell } from "../scripts/prerender.mjs";
// @ts-expect-error — idem
import { ROUTES } from "../scripts/seo-routes.mjs";

type Route = { path: string; lang: string; title: string; description: string; canonical?: string; alternates?: [string, string][]; kind?: string };
const routes = ROUTES as Route[];
const packs = { de, en, fr, es };
const shell = readFileSync(join(import.meta.dir, "../index.html"), "utf8");

/** Tous les textes d'un objet, à plat. */
const strings = (o: unknown): string[] => (typeof o === "string" ? [o] : o && typeof o === "object" ? Object.values(o).flatMap(strings) : []);

describe("adresses publiques", () => {
  test("uniques, et 12 accueils + tous les sujets en 4 langues", () => {
    expect(new Set(routes.map((r) => r.path)).size).toBe(routes.length);
    expect(routes.filter((r) => r.kind === "home")).toHaveLength(Object.keys(HOME_PATHS).length);
    expect(routes.filter((r) => r.kind === "topic")).toHaveLength(TOPIC_IDS.length * TOPIC_LANGS.length);
  });
  test("hreflang réciproque : chaque version cite toutes les autres, elle comprise", () => {
    for (const r of routes.filter((x) => x.alternates)) {
      expect(r.alternates).toContainEqual([r.lang, r.path]);
      for (const [, path] of r.alternates!) expect(routes.find((x) => x.path === path)?.alternates).toEqual(r.alternates!);
    }
  });
  test("titre et description : uniques, et assez courts pour ne pas être coupés", () => {
    const listed = routes.filter((r) => !r.canonical);
    expect(new Set(listed.map((r) => r.title)).size).toBe(listed.length);
    expect(new Set(listed.map((r) => r.description)).size).toBe(listed.length);
    const long = listed.filter((r) => r.kind && (r.title.length > 62 || r.description.length > 165));
    expect(long.map((r) => `${r.path} ${r.title.length}/${r.description.length}`)).toEqual([]);
  });
});

describe("HTML pour Google", () => {
  const route = routes.find((r) => r.path === TOPICS.lagerkraefte.fr.path)!;
  const html: string = assemble(shell, route, "<main><h1>$& Titre</h1></main>");
  test("langue, canonical, versions, fiche JSON valide", () => {
    expect(html).toContain('<html lang="fr"');
    expect(html).toContain(`<link rel="canonical" href="https://www.tred-tutor.de${route.path}" />`);
    expect(html.match(/rel="alternate" hreflang=/g)).toHaveLength(5);
    expect(html).toContain('hreflang="x-default" href="https://www.tred-tutor.de/lagerkraefte-berechnen"');
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1];
    expect(JSON.parse(json)["@graph"].map((x: { "@type": string }) => x["@type"])).toEqual(["Organization", "WebPage", "BreadcrumbList"]);
  });
  test("le code de Google Search Console reste dans la page servie", () => {
    expect(html).toContain('<meta name="google-site-verification" content="kuVl5tZOzgECsUU07MJLwjklHpIFFOutHXQY9wGL02U" />');
  });
  test("un seul <h1>, et le contenu n'est pas lu comme un motif", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("<h1>$& Titre</h1>");
  });
  test("les adresses inconnues sont en noindex, jamais une page publique", () => {
    const hidden: string = hideShell(shell);
    expect(hidden).toContain('name="robots" content="noindex"');
    expect(hideShell(hidden)).toBe(hidden);
    expect(assemble(hidden, route, "<h1>x</h1>")).not.toContain("noindex");
  });
  test("l'arabe se lit de droite à gauche", () => {
    expect(assemble(shell, routes.find((r) => r.path === "/ar"), "<h1>x</h1>")).toContain('<html lang="ar" dir="rtl"');
  });
});

describe("textes des pages", () => {
  test("les quatre langues ont la même structure", () => {
    const shape = (o: unknown): unknown => (Array.isArray(o) ? o.map(shape) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : "x");
    const sections = (p: typeof de) => TOPIC_IDS.map((id) => p.topics[id].sections.map((s) => shape(s.blocks)));
    for (const [lang, p] of Object.entries(packs)) {
      expect([lang, shape(p.ui)]).toEqual([lang, shape(de.ui)]);
      expect([lang, sections(p)]).toEqual([lang, sections(de)]);
    }
  });
  test("règles de l'accueil : ni prix, ni autre assistant, ni promesse absolue", () => {
    for (const text of [...strings(packs), ...routes.flatMap((r) => [r.title, r.description])]) {
      expect(text).not.toMatch(/ChatGPT|GPT-?\d|Gemini|Copilot|Claude|Perplexity|\bRDM\b/i);
      expect(text).not.toMatch(/\d\s?€|€\s?\d/);
      expect([text, absoluteClaims(text)]).toEqual([text, []]);
    }
  });
});

describe("calculateurs", () => {
  test("les valeurs écrites dans l'exemple", () => {
    expect(beamReactions({ l: 4, f: 6, a: 1, q: 0 })).toEqual({ a: 4.5, b: 1.5 });
    expect(beamReactions({ l: 4, f: 0, a: 0, q: 2 })).toEqual({ a: 4, b: 4 });
    expect(studyLoad(15, 2)).toEqual({ hours: 67.5, days: 15 });
  });
  test("une saisie impossible ne donne pas de résultat", () => {
    expect(beamReactions({ l: 0, f: 6, a: 0, q: 0 })).toBeNull();
    expect(beamReactions({ l: 4, f: 6, a: 5, q: 0 })).toBeNull();
    expect(beamReactions({ l: 4, f: Number.NaN, a: 1, q: 0 })).toBeNull();
    expect(studyLoad(0, 2)).toBeNull();
    expect(studyLoad(1.5, 2)).toBeNull();
  });
  test("exercices : chaque solution écrite est le résultat du calcul, dans les quatre langues", () => {
    for (const [lang, p] of Object.entries(packs)) {
      const seen = p.topics.aufgaben.sections.flatMap((s) => s.blocks).flatMap((b) => (typeof b === "object" && "exercise" in b ? [b.exercise] : []));
      expect(seen.map((e) => e.id).sort()).toEqual(Object.keys(EXERCISES).sort() as never);
      for (const e of seen) {
        const { beam, tex } = EXERCISES[e.id] as { beam: Beam; tex: string[] };
        const { a, b } = supports(beam);
        expect([lang, e.id, e.result]).toEqual([lang, e.id, expect.stringContaining(`A = ${String(a).replace("-", "−")} kN, B = ${b} kN.`)]);
        expect(tex).toHaveLength(e.lines.length);
        expect(tex.at(-1)).toContain(`=${a}\\,\\mathrm{kN}`);
        expect(tex.at(-2)).toContain(`B=${b}\\,\\mathrm{kN}`);
      }
    }
  });
  test("efforts intérieurs : saut, maximum et retour à zéro aux appuis", () => {
    const s = sectionForces({ l: 4, f: 6, a: 1, q: 0 })!;
    expect(s.v).toEqual([[0, 4.5], [1, 4.5], [1, -1.5], [4, -1.5]]);
    expect(s.maxM).toEqual([1, 4.5]);
    expect(s.m.at(-1)![1]).toBeCloseTo(0);
    // Charge répartie seule : q·l²/8 au milieu.
    expect(sectionForces({ l: 5, f: 0, a: 0, q: 2 })!.maxM[0]).toBeCloseTo(2.5);
    expect(sectionForces({ l: 5, f: 0, a: 0, q: 2 })!.maxM[1]).toBeCloseTo(6.25);
    // Les deux : l'effort tranchant s'annule entre la force et B.
    const both = sectionForces({ l: 6, f: 6, a: 2, q: 3 })!;
    expect(both.maxM[0]).toBeCloseTo(7 / 3);
    expect(both.maxM[1]).toBeCloseTo(13 * (7 / 3) - 1.5 * (7 / 3) ** 2 - 6 * (1 / 3));
    // Une force posée sur un appui ne charge pas la poutre.
    expect(sectionForces({ l: 4, f: 6, a: 0, q: 0 })!.maxV).toBeCloseTo(0);
    expect(sectionForces({ l: 4, f: 6, a: 4, q: 0 })!.maxV).toBeCloseTo(0);
  });
  test("sections : formules, et valeur connue d'un profilé du commerce", () => {
    expect(crossSection("rect", [40, 60])).toEqual({ area: 2400, i: 720_000, w: 24_000 });
    expect(crossSection("rect", [60, 40])!.i).toBe(320_000);
    expect(crossSection("circle", [40])!.i).toBeCloseTo(125_663.7, 1);
    expect(crossSection("pipe", [40, 30])!.i).toBeCloseTo(85_902.9, 1);
    expect(crossSection("triangle", [40, 60])).toEqual({ area: 1200, i: 240_000, w: 6000 });
    // IPE 200 : 1943 cm⁴ dans les tables, congés compris ; sans eux, un peu moins.
    const ipe = crossSection("ibeam", [100, 200, 5.6, 8.5])!.i / 1e4;
    expect(ipe).toBeGreaterThan(1800);
    expect(ipe).toBeLessThan(1943);
  });
  test("sections impossibles : pas de résultat", () => {
    expect(crossSection("pipe", [30, 40])).toBeNull();
    expect(crossSection("ibeam", [100, 20, 6, 10])).toBeNull();
    expect(crossSection("rect", [40])).toBeNull();
    expect(crossSection("rect", [0, 60])).toBeNull();
  });
  test("espaces insécables : le texte change, jamais une formule", () => {
    expect(glue(["Quoi ? « F = 10 kN »", "5 minutes"])).toEqual(["Quoi\u00a0? «\u00a0F\u00a0=\u00a010\u00a0kN\u00a0»", "5 minutes"]);
    for (const p of Object.values(packs))
      for (const t of Object.values(p.topics)) {
        const texOf = (x: typeof t) => x.sections.flatMap((s) => s.blocks).flatMap((b) => (typeof b === "object" && "example" in b ? b.example.tex : typeof b === "object" && "tex" in b ? [b.tex] : []));
        expect(texOf(glue(t))).toEqual(texOf(t));
      }
  });
});
