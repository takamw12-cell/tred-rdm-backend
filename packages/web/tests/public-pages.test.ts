import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { absoluteClaims } from "../src/api/lib/ad-claims";
import { de } from "../src/web/data/seo/de";
import { en } from "../src/web/data/seo/en";
import { es } from "../src/web/data/seo/es";
import { fr } from "../src/web/data/seo/fr";
import { HOME_PATHS, TOPIC_IDS, TOPIC_LANGS, TOPICS } from "../src/web/data/seo/routes";
import { beamReactions, studyLoad } from "../src/web/lib/beam-reactions";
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
  test("uniques, et 12 accueils + 6 sujets en 4 langues", () => {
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
});
