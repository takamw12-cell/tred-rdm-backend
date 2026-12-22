import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, spyOn, mock } from 'bun:test'
const vi = { spyOn, restoreAllMocks: () => mock.restore() }
import { GRID_H, GRID_W, HANDNOTE_LIMITS, handTextWidth, layoutMindMap, parseSketch } from '../src/web/lib/handnote/handnote'
import type { MindMap, Sketch, SketchInk, SketchItem, SketchPoint } from '../src/web/lib/handnote/types'
import { drawMindMap, drawSketch, INK, SCALE, type Scene, type ScenePath, type SceneText } from '../src/web/lib/handnote/sketch'

/*
  Dessin à main levée d'un croquis et d'une carte mentale (sketch.ts) : scènes reproductibles, chaque élément tracé à
  l'encre du carnet, tout dans le cadre, légendes lisibles. Environnement node : roughjs n'a pas besoin du DOM.
  Pen n'est pas exporté : il est testé à travers drawSketch et drawMindMap.
*/

afterEach(() => {
  vi.restoreAllMocks()
})

// ---------------------------------------------------------------------------
// Outils

type Kind = SketchItem['kind']

const ARITY: Record<string, number> = { M: 2, L: 2, C: 6 }

/** Commandes d'un attribut d produit par roughjs : M, L et C, en coordonnées absolues. */
function commands(d: string): Array<{ op: string; args: number[] }> {
  return d
    .trim()
    .split(/\s*(?=[MLC])/)
    .filter(Boolean)
    .map((segment) => ({
      op: segment.charAt(0),
      args: segment.slice(1).split(/[\s,]+/).filter(Boolean).map(Number),
    }))
}

/** Défauts d'un attribut d : vide, commande inconnue, mauvais nombre d'arguments, nombre non fini. */
function dProblems(d: string): string[] {
  if (!d.trim()) return ['d vide']
  const problems: string[] = []
  const cmds = commands(d)
  if (cmds[0]?.op !== 'M') problems.push(`commence par « ${cmds[0]?.op ?? ''} »`)
  for (const { op, args } of cmds) {
    const arity = ARITY[op]
    if (arity === undefined) problems.push(`commande inconnue « ${op} »`)
    else if (args.length !== arity) problems.push(`${op} suivi de ${args.length} nombres`)
    if (args.some((v) => !Number.isFinite(v))) problems.push(`nombre non fini après ${op}`)
  }
  return problems
}

/** Tous les points (x, y) des chemins d'une scène. */
function scenePoints(scene: Scene): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (const path of scene.paths) {
    for (const { args } of commands(path.d)) {
      for (let i = 0; i + 1 < args.length; i += 2) out.push([args[i] ?? Number.NaN, args[i + 1] ?? Number.NaN])
    }
  }
  return out
}

/** Plus grand débordement d'un tracé hors du viewBox, en unités du dessin (0 s'il reste dedans, NaN si un point l'est). */
function overflow(scene: Scene): number {
  let worst = 0
  const right = scene.x + scene.width
  const bottom = scene.y + scene.height
  for (const [x, y] of scenePoints(scene)) worst = Math.max(worst, scene.x - x, x - right, scene.y - y, y - bottom)
  return worst
}

/** Débordement hors de la grille seule (600 × 360), sans tenir compte de l'agrandissement du viewBox. */
function overflowGrid(scene: Scene): number {
  let worst = 0
  for (const [x, y] of scenePoints(scene)) worst = Math.max(worst, -x, x - GRID_W * SCALE, -y, y - GRID_H * SCALE)
  return worst
}

/** Texte d'une légende tel qu'il s'affiche, indices compris. */
const plain = (t: SceneText) => t.parts.map((p) => p.text).join('')

/** Étendue horizontale estimée d'un texte, avec la même estimation de largeur que le code (handTextWidth). */
function textExtent(t: SceneText): [number, number] {
  const w = handTextWidth(plain(t), t.size / SCALE, (t.weight ?? 400) >= 600) * SCALE
  if (t.anchor === 'middle') return [t.x - w / 2, t.x + w / 2]
  if (t.anchor === 'start') return [t.x, t.x + w]
  return [t.x - w, t.x]
}

/** Légendes qui sortent du cadre : position hors du viewBox, ou texte (largeur estimée) qui dépasse. */
function textsOutside(scene: Scene): string[] {
  return scene.texts
    .filter((t) => {
      const [left, right] = textExtent(t)
      const x1 = scene.x + scene.width
      const y1 = scene.y + scene.height
      return t.x < scene.x || t.x > x1 || t.y < scene.y || t.y > y1 || left < scene.x - 1 || right > x1 + 1
    })
    .map(plain)
}

const INKS = new Set<string>(Object.values(INK))

/** Couleur visible d'un chemin : son trait, ou son remplissage pour une surface pleine. */
const colorOf = (p: ScenePath) => (p.stroke !== 'none' ? p.stroke : p.fill)

/** Défauts de couleur d'un chemin : encre hors du carnet, chemin invisible, trait sans épaisseur. */
function inkProblems(p: ScenePath): string[] {
  const problems: string[] = []
  if (p.stroke !== 'none' && !INKS.has(p.stroke)) problems.push(`trait ${p.stroke}`)
  if (p.fill !== 'none' && !INKS.has(p.fill)) problems.push(`remplissage ${p.fill}`)
  if (p.stroke === 'none' && p.fill === 'none') problems.push('chemin invisible')
  if (p.stroke !== 'none' && !(p.strokeWidth > 0)) problems.push(`épaisseur ${p.strokeWidth}`)
  return problems
}

/** Nombre de passages du stylo dans un chemin (un « M » par passage). */
const strokes = (p: ScenePath | undefined) => (p?.d.match(/M/g) ?? []).length

const sketchOf = (...items: SketchItem[]): Sketch => ({ caption: '', items })

/** Marge du tracé main levée et des petits symboles autour d'un point posé au bord (5 cases de la grille). */
const MARGE = 30

/** Rapport de contraste WCAG 2 entre deux couleurs « #rrggbb ». */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r = 0, g = 0, bl = 0] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// ---------------------------------------------------------------------------
// Croquis de test

/** Un exemple de chaque élément, au milieu de la grille, tel que l'IA les décrit. Le type impose les 22 sortes. */
const SAMPLES: { [K in Kind]: SketchItem & { kind: K } } = {
  line: { kind: 'line', from: [10, 50], to: [90, 50] },
  arrow: { kind: 'arrow', from: [30, 8], to: [30, 28], label: 'F_A' },
  rect: { kind: 'rect', at: [20, 28], w: 60, h: 4, label: 'Balken' },
  circle: { kind: 'circle', at: [50, 30], r: 6, label: 'D' },
  polyline: { kind: 'polyline', points: [[10, 10], [30, 20], [50, 10]], closed: true },
  curve: { kind: 'curve', points: [[10, 40], [30, 30], [50, 35], [70, 20]] },
  text: { kind: 'text', at: [50, 8], text: 'Freischnitt' },
  festlager: { kind: 'festlager', at: [20, 32] },
  loslager: { kind: 'loslager', at: [80, 32] },
  einspannung: { kind: 'einspannung', at: [10, 30], side: 'left' },
  moment: { kind: 'moment', at: [50, 30], r: 4, ccw: true, label: 'M_{max}' },
  spring: { kind: 'spring', from: [50, 8], to: [50, 30], label: 'c' },
  damper: { kind: 'damper', from: [60, 8], to: [60, 30], label: 'd' },
  resistor: { kind: 'resistor', from: [10, 20], to: [40, 20], label: 'R_1' },
  capacitor: { kind: 'capacitor', from: [40, 20], to: [70, 20], label: 'C_1' },
  inductor: { kind: 'inductor', from: [70, 20], to: [90, 20], label: 'L_1' },
  voltage_source: { kind: 'voltage_source', from: [10, 50], to: [10, 20], label: 'U_0' },
  current_source: { kind: 'current_source', from: [90, 20], to: [90, 50], label: 'I_0' },
  ground: { kind: 'ground', at: [50, 50] },
  node: { kind: 'node', at: [40, 20], label: 'K' },
  dim: { kind: 'dim', from: [20, 45], to: [80, 45], label: 'l' },
  axes: { kind: 'axes', at: [10, 55], w: 80, h: 45, x: 'x', y: 'M_b(x)' },
}
const KINDS = Object.keys(SAMPLES) as Kind[]

/** Croquis typique de mécanique : poutre sur deux appuis, mur hachuré, force, moment, cote, axe, déformée. */
const POUTRE: Sketch = {
  caption: 'Balken auf zwei Stützen',
  items: [
    { kind: 'rect', at: [5, 18], w: 5, h: 18, hatch: true },
    { kind: 'rect', at: [15, 26], w: 70, h: 4 },
    { kind: 'festlager', at: [20, 30] },
    { kind: 'loslager', at: [80, 30] },
    { kind: 'arrow', from: [50, 8], to: [50, 26], label: 'F' },
    { kind: 'moment', at: [65, 18], r: 4, ccw: false, label: 'M_0' },
    { kind: 'dim', from: [20, 45], to: [80, 45], label: 'l' },
    { kind: 'line', from: [12, 28], to: [92, 28], dashdot: true },
    { kind: 'curve', points: [[20, 38], [50, 42], [80, 38]], color: 'green' },
    { kind: 'text', at: [50, 54], text: 'Freischnitt' },
  ],
}

/** La plus longue légende acceptée par parseSketch (24 caractères), avec un indice. */
const L24 = 'Biegemomentenverlauf_max'
const COINS: SketchPoint[] = [[0, 0], [GRID_W, 0], [0, GRID_H], [GRID_W, GRID_H]]

/** Éléments posés sur les bords et aux quatre coins de la grille, légendes les plus longues. */
const BORDS: Sketch = {
  caption: 'Bords',
  items: [
    { kind: 'line', from: [0, 0], to: [100, 60] },
    { kind: 'line', from: [0, 60], to: [100, 0], dashed: true },
    { kind: 'line', from: [0, 30], to: [100, 30], dashdot: true },
    { kind: 'arrow', from: [0, 0], to: [100, 60], label: L24 },
    { kind: 'arrow', from: [100, 60], to: [0, 0], label: L24 },
    { kind: 'dim', from: [0, 60], to: [100, 60], label: L24 },
    { kind: 'dim', from: [0, 0], to: [0, 60], label: L24 },
    { kind: 'rect', at: [0, 0], w: 100, h: 60, hatch: true, label: L24 },
    { kind: 'polyline', points: [[0, 0], [100, 0], [100, 60], [0, 60]], closed: true },
    { kind: 'curve', points: [[0, 60], [50, 0], [100, 60]] },
    { kind: 'axes', at: [0, 60], w: 100, h: 60, x: L24, y: L24 },
    { kind: 'text', at: [0, 0], text: L24 },
    { kind: 'text', at: [100, 60], text: L24 },
    { kind: 'festlager', at: [50, 0] },
    { kind: 'loslager', at: [80, 0] },
    { kind: 'einspannung', at: [0, 30], side: 'left' },
    { kind: 'einspannung', at: [100, 30], side: 'right' },
    ...COINS.flatMap((at, i): SketchItem[] => [
      { kind: 'node', at, label: L24 },
      { kind: 'ground', at },
      { kind: 'moment', at, r: 3, ccw: i % 2 === 0, label: L24 },
      { kind: 'circle', at, r: 3, label: L24 },
    ]),
  ],
}

const DIPOLES = ['spring', 'damper', 'resistor', 'capacitor', 'inductor', 'voltage_source', 'current_source'] as const

/** Les sept dipôles le long des quatre bords, dans les deux sens. */
const BORDS_DIPOLES: Sketch = {
  caption: 'Dipole am Rand',
  items: DIPOLES.flatMap((kind): SketchItem[] => [
    { kind, from: [0, 0], to: [100, 0], label: L24 },
    { kind, from: [100, 60], to: [0, 60], label: L24 },
    { kind, from: [0, 60], to: [0, 0], label: L24 },
    { kind, from: [100, 0], to: [100, 60], label: L24 },
  ]),
}

const GRAINES = [0, 1, 7, 42, -3, 123_456_789, 1_999_999_999]

/** Poutre posée tout en bas de la grille, appuis sur le bord : l'IA ne laisse pas toujours les 6 cases demandées. */
const APPUIS_EN_BAS = parseSketch({
  caption: 'Balken am unteren Rand',
  items: [
    { kind: 'rect', at: [20, 56], w: 60, h: 4 },
    { kind: 'festlager', at: [20, 60] },
    { kind: 'loslager', at: [80, 60] },
  ],
})

/** Texte libre le plus long que parseSketch accepte (coupé à 60 caractères avec « … »). */
const TEXTE_LONG = parseSketch({
  caption: '',
  items: [{ kind: 'text', at: [50, 30], text: 'Biegelinie w(x) des Kragträgers unter Einzellast am freien Ende' }],
})

/** Carte mentale à libellés courts : un nœud = une ligne. */
const MAP: MindMap = {
  center: 'Werkstoffe',
  branches: [
    { label: 'Metalle', children: ['Stahl', 'Aluminium'] },
    { label: 'Kunststoffe', children: ['Thermoplaste', 'Duroplaste', 'Elastomere'] },
    { label: 'Keramik', children: [] },
    { label: 'Verbund', children: ['GFK'] },
  ],
}

// ---------------------------------------------------------------------------

describe('drawSketch : reproductible', () => {
  it('même croquis et même graine : scène strictement identique', () => {
    const a = drawSketch(POUTRE, 424_242)
    const b = drawSketch(POUTRE, 424_242)
    expect(b).toStrictEqual(a)
    expect(a.paths.length).toBeGreaterThan(20)
  })

  it("ne garde aucun état d'un dessin à l'autre et ne touche pas au croquis reçu", () => {
    const copy = structuredClone(POUTRE)
    const first = drawSketch(POUTRE, 99)
    drawSketch(sketchOf(...Object.values(SAMPLES)), 99)
    drawMindMap(layoutMindMap(MAP), 99)
    expect(drawSketch(POUTRE, 99)).toStrictEqual(first)
    expect(POUTRE).toStrictEqual(copy)
  })

  it('graine différente : chaque trait tremble autrement, mais structure, encres et textes restent', () => {
    const a = drawSketch(POUTRE, 1)
    const b = drawSketch(POUTRE, 2)
    expect(b.paths).toHaveLength(a.paths.length)
    a.paths.forEach((p, i) => {
      const q = b.paths[i]
      expect(q?.d).not.toBe(p.d)
      expect({ ...q, d: '' }).toStrictEqual({ ...p, d: '' })
    })
    expect(b.texts).toStrictEqual(a.texts)
  })

  it('graine nulle, négative, décimale ou très grande : roughjs ne tire jamais au hasard', () => {
    const random = vi.spyOn(Math, 'random')
    for (const seed of [0, -0, -1, -987_654_321, 0.5, -2.5, 2_000_000_000, Number.MAX_SAFE_INTEGER]) {
      expect(drawSketch(POUTRE, seed), `graine ${seed}`).toStrictEqual(drawSketch(POUTRE, seed))
    }
    expect(random).not.toHaveBeenCalled()
  })

  // Corrigé le 13 déc. 2026 : une graine non finie devenait NaN, que roughjs traite comme nulle (Math.random à chaque trait).
  it('graine non finie (NaN, Infinity) : le dessin reste reproductible, comme avec la graine 1', () => {
    for (const seed of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(drawSketch(POUTRE, seed)).toStrictEqual(drawSketch(POUTRE, seed))
      expect(drawSketch(POUTRE, seed)).toStrictEqual(drawSketch(POUTRE, 1))
    }
  })
})

describe('drawSketch : les 22 éléments du croquis', () => {
  it("l'échantillon couvre les 22 sortes d'éléments", () => {
    expect(KINDS).toHaveLength(22)
    expect(new Set(KINDS).size).toBe(22)
  })

  for (const kind of KINDS.filter((k) => k !== 'text')) {
    it(`« ${kind} » : au moins un chemin, d valide, encre du carnet, rien hors du cadre`, () => {
      const scene = drawSketch(sketchOf(SAMPLES[kind]), 5)
      expect(scene.paths.length).toBeGreaterThan(0)
      for (const path of scene.paths) {
        expect(dProblems(path.d), path.d.slice(0, 80)).toEqual([])
        expect(inkProblems(path)).toEqual([])
      }
      for (const text of scene.texts) expect(INKS.has(text.color)).toBe(true)
      expect(overflow(scene)).toBe(0)
      expect(textsOutside(scene)).toEqual([])
    })
  }

  it("« text » : un texte à l'encre bleue, sans aucun chemin", () => {
    const scene = drawSketch(sketchOf(SAMPLES.text), 5)
    expect(scene.paths).toEqual([])
    expect(scene.texts).toHaveLength(1)
    expect(scene.texts[0]).toMatchObject({ parts: [{ text: 'Freischnitt', pos: 'base' }], color: INK.blue, anchor: 'middle' })
  })

  it('encres par défaut : structure au crayon, forces et moments en rouge, courbes et légendes en bleu', () => {
    const expected: Partial<Record<Kind, string>> = { arrow: INK.red, moment: INK.red, curve: INK.blue }
    for (const kind of KINDS.filter((k) => k !== 'text')) {
      const scene = drawSketch(sketchOf(SAMPLES[kind]), 5)
      expect(new Set(scene.paths.map(colorOf)), kind).toEqual(new Set([expected[kind] ?? INK.black]))
      const labelInk = kind === 'arrow' || kind === 'moment' ? INK.red : INK.blue
      for (const text of scene.texts) expect(text.color, kind).toBe(labelInk)
    }
  })

  it("l'encre demandée colore le trait ; légendes bleues, sauf flèche et moment écrits à la couleur du trait", () => {
    const colored: Array<[SketchItem, SketchInk]> = [
      [{ ...SAMPLES.line, color: 'green' }, 'green'],
      [{ ...SAMPLES.arrow, color: 'blue' }, 'blue'],
      [{ ...SAMPLES.rect, hatch: true, color: 'red' }, 'red'],
      [{ ...SAMPLES.circle, color: 'green' }, 'green'],
      [{ ...SAMPLES.polyline, color: 'red' }, 'red'],
      [{ ...SAMPLES.curve, color: 'black' }, 'black'],
      [{ ...SAMPLES.moment, color: 'green' }, 'green'],
    ]
    for (const [item, ink] of colored) {
      const scene = drawSketch(sketchOf(item), 3)
      expect(new Set(scene.paths.map(colorOf)), item.kind).toEqual(new Set([INK[ink]]))
      const labelInk = item.kind === 'arrow' || item.kind === 'moment' ? INK[ink] : INK.blue
      for (const text of scene.texts) expect(text.color, item.kind).toBe(labelInk)
    }
    expect(drawSketch(sketchOf({ ...SAMPLES.text, color: 'red' }), 3).texts[0]?.color).toBe(INK.red)
  })

  it('éléments de taille nulle ou minimale : ni NaN, ni exception, rien hors du cadre', () => {
    const scene = drawSketch(
      sketchOf(
        { kind: 'rect', at: [100, 30], w: 0, h: 10, hatch: true },
        { kind: 'axes', at: [100, 60], w: 0, h: 20, x: 'x', y: 'y' },
        { kind: 'circle', at: [50, 30], r: 0.3 },
        { kind: 'moment', at: [50, 30], r: 1.5, ccw: false },
        { kind: 'arrow', from: [20, 20], to: [20, 20], label: 'F' },
        { kind: 'resistor', from: [40, 40], to: [40, 40] },
      ),
      12,
    )
    for (const path of scene.paths) expect(dProblems(path.d)).toEqual([])
    expect(overflow(scene)).toBeLessThanOrEqual(MARGE)
    expect(textsOutside(scene)).toEqual([])
  })
})

describe('drawSketch : le dessin reste dans son cadre', () => {
  it('viewBox de 600 × 360 pour un croquis qui tient dans la grille ; croquis vide = scène vide', () => {
    for (const scene of [drawSketch(POUTRE, 1), drawSketch(POUTRE, 1, { labelScale: 1.3 })]) {
      expect([scene.x, scene.y, scene.width, scene.height]).toEqual([0, 0, GRID_W * SCALE, GRID_H * SCALE])
      expect([scene.width, scene.height]).toEqual([600, 360])
    }
    expect(drawSketch(sketchOf(), 1)).toStrictEqual({ x: 0, y: 0, width: 600, height: 360, paths: [], texts: [] })
  })

  it('symboles qui dépassent la grille : le viewBox ne grandit que du côté du dépassement et contient la grille', () => {
    for (const seed of GRAINES) {
      const scene = drawSketch(BORDS, seed)
      expect(overflowGrid(scene)).toBeGreaterThan(0)
      expect(scene.x).toBeLessThanOrEqual(0)
      expect(scene.y).toBeLessThanOrEqual(0)
      expect(scene.x + scene.width).toBeGreaterThanOrEqual(GRID_W * SCALE)
      expect(scene.y + scene.height).toBeGreaterThanOrEqual(GRID_H * SCALE)
      // Le dépassement est borné (symboles de taille fixe, coordonnées ramenées dans la grille) : le dessin rétrécit peu.
      expect(scene.width).toBeLessThan(GRID_W * SCALE * 1.25)
      expect(scene.height).toBeLessThan(GRID_H * SCALE * 1.25)
    }
    const bas = drawSketch(APPUIS_EN_BAS ?? sketchOf(), 1)
    expect([bas.x, bas.y, bas.width]).toEqual([0, 0, 600])
    expect(bas.height).toBeGreaterThan(360)
  })

  it('les points de la grille sont multipliés par SCALE, au tremblé du trait près', () => {
    const scene = drawSketch(sketchOf({ kind: 'line', from: [10, 50], to: [90, 20] }), 11)
    const passes = (scene.paths[0]?.d ?? '').split('M').filter(Boolean).map((s) => commands(`M${s}`))
    expect(passes).toHaveLength(2)
    for (const pass of passes) {
      const [x0 = Number.NaN, y0 = Number.NaN] = pass[0]?.args ?? []
      const [x1 = Number.NaN, y1 = Number.NaN] = pass.at(-1)?.args.slice(-2) ?? []
      expect(Math.hypot(x0 - 10 * SCALE, y0 - 50 * SCALE)).toBeLessThan(3)
      expect(Math.hypot(x1 - 90 * SCALE, y1 - 20 * SCALE)).toBeLessThan(3)
    }
  })

  it('éléments posés sur les bords et aux coins de la grille : tracés dans le viewBox, à la marge du trait main levée près', () => {
    for (const sketch of [BORDS, BORDS_DIPOLES]) {
      expect(sketch.items.length).toBeLessThanOrEqual(HANDNOTE_LIMITS.items)
      for (const seed of GRAINES) {
        const scene = drawSketch(sketch, seed)
        expect(scenePoints(scene).length).toBeGreaterThan(100)
        expect(overflow(scene), `${sketch.caption}, graine ${seed}`).toBeLessThanOrEqual(MARGE)
      }
    }
  })

  it('légendes aux bords : position dans le cadre et texte entier dedans, même agrandi pour le téléphone', () => {
    for (const sketch of [BORDS, BORDS_DIPOLES]) {
      for (const labelScale of [1, 1.3]) {
        const scene = drawSketch(sketch, 3, { labelScale })
        expect(scene.texts.length).toBeGreaterThan(20)
        expect(textsOutside(scene), `${sketch.caption}, labelScale ${labelScale}`).toEqual([])
      }
    }
  })

  it('cas limites relus par parseSketch : appuis gardés sur le bord bas, texte long coupé mais placé dans le cadre', () => {
    expect(APPUIS_EN_BAS?.items).toContainEqual({ kind: 'loslager', at: [80, 60] })
    const item = TEXTE_LONG?.items[0]
    const text = item?.kind === 'text' ? item.text : ''
    expect(text.length).toBeGreaterThan(HANDNOTE_LIMITS.text - 5)
    expect(text.length).toBeLessThanOrEqual(HANDNOTE_LIMITS.text)
    const t = drawSketch(TEXTE_LONG ?? sketchOf(), 1).texts[0]
    expect(t?.x).toBeGreaterThan(0)
    expect(t?.x).toBeLessThan(GRID_W * SCALE)
  })

  // Corrigé le 13 déc. 2026 : le sol hachuré sous un appui posé au bord bas sortait du viewBox (≈ 38 unités) ; le viewBox
  // s'agrandit désormais vers le bas et le symbole reste entier.
  it('appuis posés sur le bord bas : le symbole reste dans le cadre (agrandi vers le bas)', () => {
    for (const seed of GRAINES) {
      const scene = drawSketch(APPUIS_EN_BAS ?? sketchOf(), seed)
      expect(overflowGrid(scene)).toBeGreaterThan(MARGE)
      expect(overflow(scene)).toBe(0)
    }
  })

  // Corrigé le 13 déc. 2026 : un texte plus large que le dessin sortait à gauche (≈ 120 unités, 340 agrandi) ; sa police
  // rétrécit désormais pour tenir dans la largeur.
  it('texte libre de 60 caractères accepté par parseSketch : il tient dans le cadre, même agrandi pour le téléphone', () => {
    for (const labelScale of [1, 1.3]) {
      const scene = drawSketch(TEXTE_LONG ?? sketchOf(), 1, { labelScale })
      const t = scene.texts[0]
      expect(t).toBeDefined()
      const [left, right] = t ? textExtent(t) : [Number.NaN, Number.NaN]
      expect(left).toBeGreaterThanOrEqual(scene.x - 1)
      expect(right).toBeLessThanOrEqual(scene.x + scene.width + 1)
      expect(textsOutside(scene)).toEqual([])
    }
  })
})

describe('drawSketch : légendes', () => {
  it('« F_A » et « M_{max} » découpés en base et indice, « x^2 » en exposant', () => {
    const scene = drawSketch(
      sketchOf(
        { kind: 'arrow', from: [20, 10], to: [20, 30], label: 'F_A' },
        { kind: 'moment', at: [60, 30], r: 4, ccw: true, label: 'M_{max}' },
        { kind: 'node', at: [40, 50], label: 'x^2' },
      ),
      8,
    )
    expect(scene.texts.map((t) => t.parts)).toEqual([
      [{ text: 'F', pos: 'base' }, { text: 'A', pos: 'sub' }],
      [{ text: 'M', pos: 'base' }, { text: 'max', pos: 'sub' }],
      [{ text: 'x', pos: 'base' }, { text: '2', pos: 'sup' }],
    ])
  })

  it('une flèche porte son étiquette, du côté de la queue, à la couleur de la flèche', () => {
    const from: SketchPoint = [20, 30]
    const to: SketchPoint = [60, 30]
    const scene = drawSketch(sketchOf({ kind: 'arrow', from, to, label: 'F_B', color: 'green' }), 4)
    expect(scene.texts).toHaveLength(1)
    const [t] = scene.texts
    expect(t?.color).toBe(INK.green)
    expect(t && plain(t)).toBe('FB')
    const distance = (p: SketchPoint) => Math.hypot((t?.x ?? Number.NaN) - p[0] * SCALE, (t?.y ?? Number.NaN) - p[1] * SCALE)
    expect(distance(from)).toBeLessThan(distance(to))
    // Sans étiquette, aucun texte.
    expect(drawSketch(sketchOf({ kind: 'arrow', from, to }), 4).texts).toEqual([])
  })

  it('labelScale agrandit les légendes des éléments sans changer le dessin ; un texte libre garde sa taille', () => {
    const normal = drawSketch(POUTRE, 21)
    const large = drawSketch(POUTRE, 21, { labelScale: 1.3 })
    expect(large.paths).toStrictEqual(normal.paths)
    expect(large.texts).toHaveLength(normal.texts.length)
    expect(normal.texts.length).toBeGreaterThan(3)
    large.texts.forEach((t, i) => {
      const before = normal.texts[i]
      expect(t.parts).toEqual(before?.parts)
      // Texte libre placé par l'IA, sans contrôle de collision : agrandi, il recouvrirait ses voisins.
      if (t.parts.map((p) => p.text).join('') === 'Freischnitt') {
        expect(t.size).toBe(before?.size)
        return
      }
      expect(t.size).toBeGreaterThan(before?.size ?? Number.POSITIVE_INFINITY)
      expect(t.size).toBeCloseTo((before?.size ?? Number.NaN) * 1.3, 0)
    })
  })

  it('flèche : sa légende ne croise jamais le fût, sur PC comme sur téléphone', () => {
    // Avant correction : « F = 5 kN » centrée à 2,6 derrière la queue, traversée par le fût sur 5,5 à 7,9 unités.
    for (const labelScale of [1, 1.3]) {
      for (const arrow of [
        { kind: 'arrow' as const, from: [40, 30] as SketchPoint, to: [52, 30] as SketchPoint, label: 'F = 5 kN' },
        { kind: 'arrow' as const, from: [10, 30] as SketchPoint, to: [20, 30] as SketchPoint, label: 'F = 5 kN' },
        { kind: 'arrow' as const, from: [50, 10] as SketchPoint, to: [50, 25] as SketchPoint, label: 'F_A = 12 kN' },
        { kind: 'arrow' as const, from: [70, 40] as SketchPoint, to: [80, 30] as SketchPoint, label: 'F_R' },
      ]) {
        const scene = drawSketch(sketchOf(arrow), 3, { labelScale })
        const [t] = scene.texts
        if (!t) throw new Error('légende absente')
        const plain = t.parts.map((p) => p.text).join('')
        const size = t.size / 6
        const w = (plain.length * t.size * 0.56) / 6
        const left = t.anchor === 'middle' ? t.x / 6 - w / 2 : t.anchor === 'start' ? t.x / 6 : t.x / 6 - w
        const baseline = t.y / 6
        const top = baseline - size * 0.85
        const bottom = baseline + size * 0.25
        // Le segment de la flèche ne coupe pas la boîte du texte.
        const [ax, ay] = arrow.from
        const [bx, by] = arrow.to
        let crosses = false
        for (let k = 0; k <= 200; k++) {
          const x = ax + ((bx - ax) * k) / 200
          const y = ay + ((by - ay) * k) / 200
          if (x > left && x < left + w && y > top && y < bottom) crosses = true
        }
        expect(crosses, `${arrow.label} ×${labelScale} : [${left.toFixed(1)}, ${(left + w).toFixed(1)}] × [${top.toFixed(1)}, ${bottom.toFixed(1)}]`).toBe(false)
      }
    }
  })

  it('cote verticale : la légende commence à côté de la ligne de cote, sans la croiser, de l’autre côté si la place manque', () => {
    for (const labelScale of [1, 1.3]) {
      for (const x of [20, 80, 97]) {
        const scene = drawSketch(sketchOf({ kind: 'dim', from: [x, 10], to: [x, 40], label: 'h = 20 mm' }), 3, { labelScale })
        const [t] = scene.texts
        if (!t) throw new Error('légende absente')
        const w = ('h = 20 mm'.length * t.size * 0.56) / 6
        const left = t.anchor === 'start' ? t.x / 6 : t.x / 6 - w
        // La boîte du texte est entièrement d'un côté de la ligne x = cote.
        expect(left > x || left + w < x, `x = ${x}, ×${labelScale} : [${left.toFixed(1)}, ${(left + w).toFixed(1)}]`).toBe(true)
      }
    }
  })
})

describe('drawSketch : traits pointillés et hachures', () => {
  const dashes = (p: ScenePath | undefined) => (p?.dash ?? '').split(/[\s,]+/).filter(Boolean).map(Number)

  it('arête cachée (dashed) et axe (dashdot) : attribut dash, un seul passage pour que les tirets restent nets', () => {
    const [dashed] = drawSketch(sketchOf({ kind: 'line', from: [10, 20], to: [90, 20], dashed: true }), 6).paths
    const [dashdot] = drawSketch(sketchOf({ kind: 'line', from: [10, 40], to: [90, 40], dashdot: true }), 6).paths
    expect(dashes(dashed)).toHaveLength(2) // tiret, blanc
    expect(dashes(dashdot)).toHaveLength(4) // trait long, blanc, point, blanc
    const [long = 0, , dot = Number.POSITIVE_INFINITY] = dashes(dashdot)
    expect(dot).toBeLessThan(long)
    expect(dashed?.dash).not.toBe(dashdot?.dash)
    expect(strokes(dashed)).toBe(1)
    expect(strokes(dashdot)).toBe(1)
  })

  it("trait plein : pas d'attribut dash, tracé repassé deux fois ; aucun autre élément n'est pointillé", () => {
    const [solid] = drawSketch(sketchOf({ kind: 'line', from: [10, 20], to: [90, 20] }), 6).paths
    expect(solid).toBeDefined()
    expect(solid && 'dash' in solid).toBe(false)
    expect(strokes(solid)).toBe(2)
    const all = drawSketch(sketchOf(...Object.values(SAMPLES)), 6)
    expect(all.paths.filter((p) => 'dash' in p)).toEqual([])
  })

  it('rectangle hachuré (mur, coupe) : des hachures en plus, à la même encre, dans le rectangle ; légende hors des hachures', () => {
    const rect: SketchItem = { kind: 'rect', at: [10, 10], w: 40, h: 20, label: 'Wand' }
    const plainRect = drawSketch(sketchOf(rect), 6)
    const hatched = drawSketch(sketchOf({ ...rect, hatch: true }), 6)
    expect(plainRect.paths).toHaveLength(1)
    expect(hatched.paths).toHaveLength(2)
    const hachures = hatched.paths.find((p) => strokes(p) > strokes(plainRect.paths[0]))
    expect(hachures).toMatchObject({ stroke: INK.black, fill: 'none' })
    expect(strokes(hachures)).toBeGreaterThan(10)
    const inside = scenePoints({ ...hatched, paths: hachures ? [hachures] : [] })
    for (const [x, y] of inside) {
      expect(x).toBeGreaterThan(10 * SCALE - 4)
      expect(x).toBeLessThan(50 * SCALE + 4)
      expect(y).toBeGreaterThan(10 * SCALE - 4)
      expect(y).toBeLessThan(30 * SCALE + 4)
    }
    // Rectangle simple : légende dedans. Hachuré : en dessous, lisible.
    const labelY = (s: Scene) => s.texts[0]?.y ?? Number.NaN
    expect(labelY(plainRect)).toBeGreaterThan(10 * SCALE)
    expect(labelY(plainRect)).toBeLessThan(30 * SCALE)
    expect(labelY(hatched)).toBeGreaterThan(30 * SCALE)
  })
})

describe('drawMindMap', () => {
  const layout = layoutMindMap(MAP)
  const nodesOf = (lay: ReturnType<typeof layoutMindMap>) => [lay.center, ...lay.branches.flatMap((b) => [b.node, ...b.children])]

  it('reproductible et sans tirage au hasard, même avec une graine nulle ou négative', () => {
    expect(layoutMindMap(MAP)).toStrictEqual(layout)
    const random = vi.spyOn(Math, 'random')
    for (const seed of [0, -1, 5, 2_000_000_001]) {
      expect(drawMindMap(layout, seed), `graine ${seed}`).toStrictEqual(drawMindMap(layout, seed))
    }
    expect(random).not.toHaveBeenCalled()
    const a = drawMindMap(layout, 5)
    const b = drawMindMap(layout, 6)
    expect(b.texts).toStrictEqual(a.texts)
    expect(b.paths.map((p) => p.d)).not.toEqual(a.paths.map((p) => p.d))
  })

  it('un texte par nœud : le thème, puis chaque branche suivie de ses feuilles', () => {
    const scene = drawMindMap(layout, 3)
    expect(scene.texts).toHaveLength(1 + 4 + 6)
    expect(scene.texts.map(plain)).toEqual([MAP.center, ...MAP.branches.flatMap((b) => [b.label, ...b.children])])
  })

  it('thème rouge en gras, branches bleues en gras, feuilles au crayon', () => {
    const [center, ...rest] = drawMindMap(layout, 3).texts
    expect(center).toMatchObject({ color: INK.red, anchor: 'middle' })
    expect(center?.weight ?? 0).toBeGreaterThanOrEqual(600)
    const branchLabels = new Set(MAP.branches.map((b) => b.label))
    for (const t of rest) {
      if (branchLabels.has(plain(t))) {
        expect(t.color).toBe(INK.blue)
        expect(t.weight ?? 0).toBeGreaterThanOrEqual(600)
      } else {
        expect(t.color).toBe(INK.black)
        expect(t.weight).toBeUndefined()
      }
    }
  })

  it("suit la mise en page : dimensions × SCALE, chaque texte à l'abscisse, sur la ligne et à la taille de son nœud", () => {
    const scene = drawMindMap(layout, 3)
    expect([scene.width, scene.height]).toEqual([layout.width * SCALE, layout.height * SCALE])
    const nodes = nodesOf(layout)
    expect(scene.texts).toHaveLength(nodes.length)
    scene.texts.forEach((t, i) => {
      const node = nodes[i]
      expect(t.anchor).toBe(node?.anchor)
      expect(t.x).toBeCloseTo((node?.x ?? Number.NaN) * SCALE, 1)
      expect(t.size).toBeCloseTo((node?.size ?? Number.NaN) * SCALE, 1)
      expect(Math.abs(t.y - (node?.y ?? Number.NaN) * SCALE)).toBeLessThan((node?.size ?? 0) * SCALE)
    })
  })

  it('libellés sur plusieurs lignes : un texte par ligne, alignés et empilés', () => {
    const map: MindMap = {
      center: 'Grundlagen der Festigkeitslehre',
      branches: [
        { label: 'Spannungen und Dehnungen', children: ['Normalspannung bei Zug und Druck', 'Schub'] },
        { label: 'Hooke', children: ['linear-elastisch'] },
      ],
    }
    const lay = layoutMindMap(map)
    const scene = drawMindMap(lay, 2)
    const groups = nodesOf(lay).map((n) => n.lines)
    expect(groups[0]).toHaveLength(3)
    expect(groups.some((g, i) => i > 0 && g.length === 2)).toBe(true)
    expect(scene.texts.map(plain)).toEqual(groups.flat())
    let k = 0
    for (const group of groups) {
      const texts = scene.texts.slice(k, k + group.length)
      k += group.length
      for (let i = 1; i < texts.length; i++) {
        expect(texts[i]?.x).toBe(texts[0]?.x)
        expect(texts[i]?.y ?? Number.NaN).toBeGreaterThan(texts[i - 1]?.y ?? Number.POSITIVE_INFINITY)
      }
    }
  })

  it('thème entouré de rouge, branches reliées et soulignées en bleu, feuilles reliées au crayon', () => {
    const scene = drawMindMap(layout, 3)
    const count = (ink: string) => scene.paths.filter((p) => colorOf(p) === ink).length
    expect(count(INK.red)).toBe(1)
    expect(count(INK.blue)).toBe(2 * MAP.branches.length)
    expect(count(INK.black)).toBe(MAP.branches.reduce((n, b) => n + b.children.length, 0))
    for (const path of scene.paths) {
      expect(dProblems(path.d)).toEqual([])
      expect(inkProblems(path)).toEqual([])
    }
  })

  it('carte la plus grande permise (6 branches de 4 feuilles, libellés longs) : tout reste dans le cadre', () => {
    const big: MindMap = {
      center: 'Werkstoffe Eigenschaften Prüfung',
      branches: Array.from({ length: HANDNOTE_LIMITS.branches }, (_, b) => ({
        label: `Zweig ${b + 1} mit langem Titel`,
        children: Array.from({ length: HANDNOTE_LIMITS.children }, (_, c) => `Kind ${b + 1}.${c + 1} mit längerem Stichwort`),
      })),
    }
    const lay = layoutMindMap(big)
    for (const seed of [0, 9, -4]) {
      const scene = drawMindMap(lay, seed)
      expect(scene.texts).toHaveLength(nodesOf(lay).reduce((n, node) => n + node.lines.length, 0))
      expect(overflow(scene)).toBeLessThanOrEqual(SCALE)
      expect(textsOutside(scene)).toEqual([])
    }
  })
})

describe('INK : encres du carnet', () => {
  const css = readFileSync(new URL('../src/web/components/handnote/handnote.css', import.meta.url), 'utf8')
  const cssColors = (name: string) =>
    [...css.matchAll(new RegExp(`--hn-${name}:\\s*(#[0-9a-f]{6})`, 'gi'))].map((m) => (m[1] ?? '').toLowerCase())

  it("quatre encres distinctes, les mêmes que l'écriture de la page (variables CSS)", () => {
    expect(Object.keys(INK).sort()).toEqual(['black', 'blue', 'green', 'red'])
    expect(INKS.size).toBe(4)
    expect(cssColors('blue')).toEqual([INK.blue])
    expect(cssColors('red')).toEqual([INK.red])
    expect(cssColors('green')).toEqual([INK.green])
    expect(cssColors('pencil')).toEqual([INK.black])
  })

  it("contraste d'au moins 4,5:1 sur le papier crème, en thème clair comme en thème sombre", () => {
    const papers = cssColors('paper')
    expect(papers.length).toBeGreaterThanOrEqual(1)
    for (const paper of papers) {
      for (const [name, ink] of Object.entries(INK)) expect(contrast(ink, paper), `${name} sur ${paper}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('performance', () => {
  it('un croquis de 40 éléments (le maximum relu par parseSketch) se dessine en moins de 500 ms', () => {
    const n = HANDNOTE_LIMITS.points
    const heavy: SketchItem[] = [
      ...Object.values(SAMPLES),
      ...Array.from({ length: 6 }, (_, i): SketchItem => ({ kind: 'rect', at: [5 + i * 15, 5], w: 12, h: 50, hatch: true })),
      ...Array.from({ length: 6 }, (_, i): SketchItem => ({
        kind: 'curve',
        points: Array.from({ length: n }, (_, k): SketchPoint => [k * 4, 30 + 20 * Math.sin(k / 3 + i)]),
      })),
      ...Array.from({ length: 6 }, (_, i): SketchItem => ({
        kind: 'polyline',
        closed: true,
        points: Array.from({ length: n }, (_, k): SketchPoint => [50 + 25 * Math.cos(k / 4 + i), 30 + 25 * Math.sin(k / 4 + i)]),
      })),
    ]
    expect(heavy).toHaveLength(HANDNOTE_LIMITS.items)
    const start = performance.now()
    const scene = drawSketch(sketchOf(...heavy), 77)
    const elapsed = performance.now() - start
    expect(scene.paths.length).toBeGreaterThan(60)
    expect(elapsed).toBeLessThan(500)
  })
})
