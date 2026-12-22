import { describe, expect, it } from 'bun:test'
import type {
  FeynmanNote,
  Flashcard,
  HandNote,
  HandNoteContent,
  MindMap,
  Sketch,
  SketchInk,
  SketchItem,
  SketchPoint,
  SketchTwoPole,
  LearningProfile,
} from '../src/web/lib/handnote/types'
import {
  GRID_H,
  GRID_W,
  HANDNOTE_LIMITS,
  MAP_FONT,
  OUTSIDE_TOLERANCE,
  cardMaterial,
  cleanTex,
  cleanText,
  decimalComma,
  digest,
  ficheMaterial,
  handNoteId,
  handTextWidth,
  labelParts,
  layoutMindMap,
  markTerms,
  paperFor,
  parseHandNote,
  parseMindMap,
  parseSketch,
  parseSketchItem,
  plainLabel,
  wrapWords,
  type MapLayout,
  type MapNode,
} from '../src/web/lib/handnote/handnote'
import { fixEscapes } from '../src/web/lib/handnote/katex-json'
import { splitMath } from '../src/web/components/handnote/math-text'

const L = HANDNOTE_LIMITS

// ---------------------------------------------------------------------------
// Outils

/**
 * Ce que l'app reçoit quand le modèle écrit une seule barre oblique (fixEscapes puis JSON.parse, comme la fonction
 * Supabase) : « \cdot » reste intact, mais « \theta » devient tabulation + « heta ».
 */
const decoded = (written: string): string => JSON.parse(fixEscapes(`"${written}"`)) as string

/** Dollars non échappés (délimiteurs de formule). */
const dollars = (text: string) => (text.match(/(?<!\\)\$/g) ?? []).length

const distance = (a: SketchPoint, b: SketchPoint) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Générateur pseudo-aléatoire reproductible (mulberry32) : mêmes tirages à chaque exécution. */
function prng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Délai des tests lourds (tirages au hasard, entrées géantes) : large, pour un PC plus lent. */
const HEAVY = 30_000

type Rand = () => number
const int = (r: Rand, min: number, max: number) => min + Math.floor(r() * (max - min + 1))
const pick = <T,>(r: Rand, values: readonly T[]): T => values[Math.floor(r() * values.length)] as T
const num = (r: Rand, min: number, max: number) => Math.round((min + r() * (max - min)) * 1000) / 1000

// ---------------------------------------------------------------------------
// Contrat des types (src/types.ts)

const ALL_KINDS = [
  'line',
  'arrow',
  'rect',
  'circle',
  'polyline',
  'curve',
  'text',
  'festlager',
  'loslager',
  'einspannung',
  'moment',
  'spring',
  'damper',
  'resistor',
  'capacitor',
  'inductor',
  'voltage_source',
  'current_source',
  'ground',
  'node',
  'dim',
  'axes',
] as const satisfies readonly SketchItem['kind'][]
// Erreur de compilation si une sorte du contrat SketchItem manque à la liste.
const noKindMissing: [Exclude<SketchItem['kind'], (typeof ALL_KINDS)[number]>] extends [never] ? true : false = true

const TWO_POLES = ['spring', 'damper', 'resistor', 'capacitor', 'inductor', 'voltage_source', 'current_source'] as const satisfies readonly SketchTwoPole[]

const CONTENT_KEYS = ['title', 'idea', 'highlights', 'formulas', 'steps', 'trap', 'tip', 'check', 'sketch', 'map'] as const satisfies readonly (keyof HandNoteContent)[]
const noContentKeyMissing: [Exclude<keyof HandNoteContent, (typeof CONTENT_KEYS)[number]>] extends [never] ? true : false = true

const INKS: readonly SketchInk[] = ['blue', 'red', 'green', 'black']

/** Champs qu'un élément validé peut porter, par sorte. */
const ALLOWED_KEYS: Record<SketchItem['kind'], readonly string[]> = {
  line: ['kind', 'from', 'to', 'dashed', 'dashdot', 'color'],
  arrow: ['kind', 'from', 'to', 'label', 'color'],
  rect: ['kind', 'at', 'w', 'h', 'hatch', 'label', 'color'],
  circle: ['kind', 'at', 'r', 'label', 'color'],
  polyline: ['kind', 'points', 'closed', 'color'],
  curve: ['kind', 'points', 'color'],
  text: ['kind', 'at', 'text', 'color'],
  festlager: ['kind', 'at'],
  loslager: ['kind', 'at'],
  einspannung: ['kind', 'at', 'side'],
  moment: ['kind', 'at', 'r', 'ccw', 'label', 'color'],
  spring: ['kind', 'from', 'to', 'label'],
  damper: ['kind', 'from', 'to', 'label'],
  resistor: ['kind', 'from', 'to', 'label'],
  capacitor: ['kind', 'from', 'to', 'label'],
  inductor: ['kind', 'from', 'to', 'label'],
  voltage_source: ['kind', 'from', 'to', 'label'],
  current_source: ['kind', 'from', 'to', 'label'],
  ground: ['kind', 'at'],
  node: ['kind', 'at', 'label'],
  dim: ['kind', 'from', 'to', 'label'],
  axes: ['kind', 'at', 'w', 'h', 'x', 'y'],
}

function expectPoint(p: SketchPoint) {
  expect(p).toHaveLength(2)
  for (const [v, max] of [
    [p[0], GRID_W],
    [p[1], GRID_H],
  ] as const) {
    expect(v >= 0 && v <= max, `point ${JSON.stringify(p)} hors grille`).toBe(true)
    expect(Math.abs(v * 10 - Math.round(v * 10)) < 1e-9, `point ${JSON.stringify(p)} pas au dixième`).toBe(true)
  }
}

/** Un élément de croquis respecte le contrat : champs permis, grille, tailles minimales, encres, légendes bornées. */
function expectValidItem(item: SketchItem) {
  const allowed = ALLOWED_KEYS[item.kind]
  expect(allowed, `sorte inconnue : ${String(item.kind)}`).toBeDefined()
  for (const key of Object.keys(item)) expect(allowed, `champ ${key} sur ${item.kind}`).toContain(key)
  const loose = item as Record<string, unknown>
  for (const flag of ['dashed', 'dashdot', 'hatch', 'closed']) if (flag in loose) expect(loose[flag]).toBe(true)
  expect('dashed' in loose && 'dashdot' in loose).toBe(false)
  if ('color' in loose) expect(INKS).toContain(loose.color)
  for (const key of ['label', 'x', 'y']) {
    if (key in loose) {
      expect(typeof loose[key]).toBe('string')
      expect((loose[key] as string).length).toBeLessThanOrEqual(L.label)
    }
  }
  switch (item.kind) {
    case 'line':
    case 'arrow':
    case 'dim':
      expectPoint(item.from)
      expectPoint(item.to)
      expect(distance(item.from, item.to)).toBeGreaterThanOrEqual(1)
      break
    case 'spring':
    case 'damper':
    case 'resistor':
    case 'capacitor':
    case 'inductor':
    case 'voltage_source':
    case 'current_source':
      expectPoint(item.from)
      expectPoint(item.to)
      expect(distance(item.from, item.to)).toBeGreaterThanOrEqual(3)
      break
    case 'polyline':
    case 'curve':
      expect(item.points.length).toBeGreaterThanOrEqual(2)
      expect(item.points.length).toBeLessThanOrEqual(L.points)
      item.points.forEach(expectPoint)
      if (item.kind === 'polyline' && item.closed) expect(item.points.length).toBeGreaterThanOrEqual(3)
      break
    case 'rect':
      expectPoint(item.at)
      expect(item.w).toBeGreaterThanOrEqual(0.3)
      expect(item.h).toBeGreaterThanOrEqual(0.3)
      expect(item.at[0] + item.w).toBeLessThanOrEqual(GRID_W + 1e-9)
      expect(item.at[1] + item.h).toBeLessThanOrEqual(GRID_H + 1e-9)
      break
    case 'circle':
      expectPoint(item.at)
      expect(item.r).toBeGreaterThanOrEqual(0.3)
      expect(item.r).toBeLessThanOrEqual(30)
      break
    case 'text':
      expectPoint(item.at)
      expect(item.text.length).toBeGreaterThan(0)
      expect(item.text.length).toBeLessThanOrEqual(L.text)
      break
    case 'moment':
      expectPoint(item.at)
      expect(item.r).toBeGreaterThanOrEqual(1.5)
      expect(item.r).toBeLessThanOrEqual(15)
      expect(typeof item.ccw).toBe('boolean')
      break
    case 'einspannung':
      expectPoint(item.at)
      expect(['left', 'right']).toContain(item.side)
      break
    case 'axes':
      expectPoint(item.at)
      expect(item.w).toBeGreaterThanOrEqual(3)
      expect(item.h).toBeGreaterThanOrEqual(3)
      expect(item.at[0] + item.w).toBeLessThanOrEqual(GRID_W + 1e-9)
      expect(item.h).toBeLessThanOrEqual(item.at[1] + 1e-9)
      break
    default:
      // festlager, loslager, ground, node
      expectPoint(item.at)
  }
}

/** Texte passé par cleanText : une seule ligne, coupé à `max` caractères puis « … » (donc max + 1 au plus). */
function expectCut(value: string, max: number) {
  expect(typeof value).toBe('string')
  expect(value.length).toBeLessThanOrEqual(max + 1)
  if (value.length > max) expect(value.endsWith('…')).toBe(true)
  expect(value).toBe(value.trim())
  expect(value).not.toMatch(/\s\s|[\t\n\r\f\v]/)
}

/** Légende passée par plainLabel : non vide, bornée, sans dollar. */
function expectLabel(value: string, max: number) {
  expect(value.length).toBeGreaterThan(0)
  expect(value.length).toBeLessThanOrEqual(max)
  expect(value).not.toContain('$')
}

/** Tous les plafonds de HANDNOTE_LIMITS et les règles de contenu d'une note validée. */
function expectWithinLimits(note: HandNoteContent) {
  expect(Object.keys(note).sort()).toEqual([...CONTENT_KEYS].sort())
  expect(note.title.length).toBeGreaterThan(0)
  expectCut(note.title, L.title)
  expectCut(note.idea, L.idea)
  expect(note.steps.length).toBeLessThanOrEqual(L.steps)
  for (const step of note.steps) {
    expect(step.length).toBeGreaterThan(0)
    expectCut(step, L.step)
  }
  expect(note.formulas.length).toBeLessThanOrEqual(L.formulas)
  for (const f of note.formulas) {
    expect(Object.keys(f).sort()).toEqual(['legend', 'tex'])
    expect(f.tex.length).toBeGreaterThan(0)
    expect(f.tex.length).toBeLessThanOrEqual(L.tex)
    expect(f.tex).not.toContain('$')
    expectCut(f.legend, L.legend)
  }
  expect(note.highlights.length).toBeLessThanOrEqual(L.highlights)
  expect(new Set(note.highlights).size).toBe(note.highlights.length)
  for (const h of note.highlights) {
    expect(h.length).toBeGreaterThanOrEqual(2)
    expect(h.length).toBeLessThanOrEqual(L.highlight)
  }
  if (note.trap) {
    expect(Object.keys(note.trap).sort()).toEqual(['right', 'wrong'])
    expect(note.trap.wrong.length).toBeGreaterThan(0)
    expect(note.trap.right.length).toBeGreaterThan(0)
    expectCut(note.trap.wrong, L.trap)
    expectCut(note.trap.right, L.trap)
  }
  expectCut(note.tip, L.tip)
  expectCut(note.check, L.check)
  if (note.sketch) {
    expect(Object.keys(note.sketch).sort()).toEqual(['caption', 'items'])
    expectCut(note.sketch.caption, L.caption)
    expect(note.sketch.items.length).toBeGreaterThan(0)
    expect(note.sketch.items.length).toBeLessThanOrEqual(L.items)
    note.sketch.items.forEach(expectValidItem)
  }
  if (note.map) {
    expectLabel(note.map.center, L.mapCenter)
    expect(note.map.branches.length).toBeGreaterThanOrEqual(2)
    expect(note.map.branches.length).toBeLessThanOrEqual(L.branches)
    for (const b of note.map.branches) {
      expectLabel(b.label, L.branchLabel)
      expect(b.children.length).toBeLessThanOrEqual(L.children)
      for (const c of b.children) expectLabel(c, L.child)
    }
  }
  // Il reste toujours quelque chose à écrire sur la page.
  expect(note.idea !== '' || note.steps.length > 0 || note.formulas.length > 0 || note.sketch !== null || note.map !== null).toBe(true)
}

// ---------------------------------------------------------------------------
// Données

const fiche = (over: Partial<FeynmanNote> = {}): FeynmanNote => ({
  id: 'f1',
  subjectId: 'tm2',
  chapterId: null,
  title: 'Biegespannung',
  purpose: 'Festigkeitsnachweis eines Balkens',
  formula: '\\sigma_b = \\dfrac{M_b}{W_b}',
  symbols: 'σ_b — Biegespannung in N/mm²\nM_b — Biegemoment in Nmm',
  derivation: 'Aus dem linearen Spannungsverlauf über die Höhe',
  explanation: 'Oben wird gestaucht, unten gedehnt.',
  analogy: 'Wie ein Sprungbrett',
  steps: '1. Lagerkräfte\n2. Momentenverlauf\n3. σ_b berechnen',
  gaps: 'Herleitung von W_b unklar',
  imageIds: ['img1'],
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
  ...over,
})

const flashcard: Flashcard = {
  id: 'c1',
  subjectId: 'tm2',
  chapterId: null,
  front: '  Was ist $\\sigma_b$?  ',
  back: '\nDie Biegespannung.\nFR : la contrainte de flexion ',
  fsrs: {},
  due: '2026-12-14T00:00:00.000Z',
  createdAt: '2026-12-13T10:00:00.000Z',
  suspended: false,
}

/** Réponses de l'IA réalistes (mêmes notes que la page de mise au point). */
const BIEGUNG = {
  title: 'Biegung eines Balkens',
  idea: 'Ein Biegemoment $M_b$ erzeugt im Querschnitt eine lineare Biegespannung: oben Druck, unten Zug. In der neutralen Faser ist die Spannung null.',
  highlights: ['Biegemoment', 'neutralen Faser', 'Biegespannung'],
  formulas: [
    { tex: '\\sigma_b = \\dfrac{M_b}{W_b}', legend: 'σ_b in N/mm², M_b in Nmm, W_b Widerstandsmoment in mm³' },
    { tex: 'W_b = \\dfrac{b h^2}{6}', legend: 'Rechteckquerschnitt b × h' },
  ],
  steps: [
    'Freischnitt zeichnen, Lagerkräfte $F_A$ und $F_B$ aus $\\sum M = 0$',
    'Momentenverlauf $M_b(x)$ bestimmen, Maximum suchen',
    'Widerstandsmoment $W_b$ des Querschnitts berechnen',
    '$\\sigma_{b,max}$ mit der zulässigen Spannung vergleichen',
  ],
  trap: { wrong: 'Die größte Spannung liegt in der neutralen Faser.', right: 'Die größte Spannung liegt am Rand, am weitesten von der neutralen Faser entfernt.' },
  tip: 'Wie ein Sprungbrett: oben wird es gestaucht, unten gedehnt.',
  check: 'Warum ist ein hochkant gestellter Balken steifer als ein flach liegender?',
  sketch: {
    caption: 'Einfeldträger mit Einzelkraft F in der Mitte',
    items: [
      { kind: 'rect', at: [12, 24], w: 76, h: 3, label: 'Balken' },
      { kind: 'festlager', at: [14, 27] },
      { kind: 'loslager', at: [86, 27] },
      { kind: 'arrow', from: [50, 8], to: [50, 23.5], label: 'F' },
      { kind: 'arrow', from: [14, 46], to: [14, 34], label: 'F_A', color: 'blue' },
      { kind: 'arrow', from: [86, 46], to: [86, 35], label: 'F_B', color: 'blue' },
      { kind: 'dim', from: [14, 54], to: [50, 54], label: 'l/2' },
      { kind: 'dim', from: [50, 54], to: [86, 54], label: 'l/2' },
      { kind: 'moment', at: [70, 14], r: 4, ccw: true, label: 'M_b' },
    ],
  },
  map: null,
}

const RC = {
  title: 'RC-Reihenschaltung',
  idea: 'Beim Einschalten lädt sich der Kondensator über den Widerstand auf; die Spannung $u_C$ steigt exponentiell mit der Zeitkonstante $\\tau = RC$.',
  highlights: ['Zeitkonstante', 'Kondensator'],
  formulas: [{ tex: 'u_C(t) = U_0 \\left(1 - e^{-t/\\tau}\\right)', legend: 'τ = R·C in s' }],
  steps: ['Nach $\\tau$: 63 % von $U_0$', 'Nach $5\\tau$: praktisch voll geladen'],
  trap: null,
  tip: 'Fünf Tau und der Kondensator ist satt.',
  check: 'Wie ändert sich τ, wenn R verdoppelt wird?',
  sketch: {
    caption: 'Spannungsquelle, Widerstand, Kondensator und Spule',
    items: [
      { kind: 'voltage_source', from: [15, 50], to: [15, 12], label: 'U_0' },
      { kind: 'line', from: [15, 12], to: [30, 12] },
      { kind: 'resistor', from: [30, 12], to: [55, 12], label: 'R' },
      { kind: 'inductor', from: [55, 12], to: [80, 12], label: 'L' },
      { kind: 'line', from: [80, 12], to: [85, 12] },
      { kind: 'capacitor', from: [85, 12], to: [85, 50], label: 'C' },
      { kind: 'line', from: [85, 50], to: [15, 50] },
      { kind: 'node', at: [85, 12], label: 'A' },
      { kind: 'ground', at: [50, 50] },
      { kind: 'spring', from: [30, 30], to: [55, 30], label: 'c' },
      { kind: 'damper', from: [58, 30], to: [76, 30], label: 'd' },
      { kind: 'current_source', from: [35, 42], to: [55, 42], label: 'I_q' },
    ],
  },
  map: null,
}

const WERKSTOFFE = {
  title: 'Werkstoffgruppen',
  idea: 'Werkstoffe werden nach Bindungsart und Aufbau in vier Gruppen eingeteilt.',
  highlights: ['Bindungsart'],
  formulas: [],
  steps: ['Metalle: Metallbindung, gute Leiter', 'Keramik: Ionen- und Atombindung, spröde'],
  trap: { wrong: 'Glas ist ein Metall.', right: 'Glas gehört zu den nichtmetallisch-anorganischen Werkstoffen.' },
  tip: 'MeKePoVe: Metalle, Keramik, Polymere, Verbunde.',
  check: 'Warum leiten Metalle Strom, Keramiken meist nicht?',
  sketch: null,
  map: {
    center: 'Werkstoffe',
    branches: [
      { label: 'Metalle', children: ['Eisenwerkstoffe', 'Nichteisenmetalle', 'Leichtmetalle (Al, Ti)'] },
      { label: 'Keramik', children: ['Oxidkeramik', 'Glas'] },
      { label: 'Polymere', children: ['Thermoplaste', 'Duroplaste', 'Elastomere'] },
      { label: 'Verbundwerkstoffe', children: ['CFK', 'GFK', 'Beton'] },
    ],
  },
}

const ANSICHTEN = {
  title: 'Dreitafelprojektion',
  idea: 'Vorderansicht, Draufsicht und Seitenansicht liegen nach Projektionsmethode 1 fest zueinander.',
  highlights: ['Projektionsmethode 1'],
  formulas: [],
  steps: ['Vorderansicht zuerst wählen', 'Draufsicht darunter, Seitenansicht von links rechts daneben', 'Verdeckte Kanten als Strichlinie'],
  trap: null,
  tip: '',
  check: 'Wo liegt die Draufsicht bei Projektionsmethode 1?',
  sketch: {
    caption: 'Winkel in drei Ansichten',
    items: [
      { kind: 'rect', at: [10, 8], w: 30, h: 18, label: 'VA' },
      { kind: 'rect', at: [55, 8], w: 18, h: 18, label: 'SA' },
      { kind: 'rect', at: [10, 34], w: 30, h: 18, label: 'DA' },
      { kind: 'line', from: [10, 17], to: [40, 17], dashed: true },
      { kind: 'line', from: [25, 4], to: [25, 56], dashed: true, color: 'red' },
      { kind: 'dim', from: [10, 4], to: [40, 4], label: '30' },
      { kind: 'axes', at: [80, 50], w: 16, h: 30, x: 't', y: 'v' },
      { kind: 'curve', points: [[80, 50], [85, 36], [90, 28], [96, 24]] },
      { kind: 'einspannung', at: [50, 46], side: 'left' },
      { kind: 'line', from: [50, 46], to: [72, 46] },
      { kind: 'text', at: [62, 56], text: 'σ_max = 120 N/mm²' },
    ],
  },
  map: null,
}

/** Réponse abîmée mais exploitable : LaTeX cassé par le JSON, alias allemands, nombres en texte, champs trop longs. */
const MESSY = {
  title: decoded(String.raw`  Winkel $\theta$ am   Hebel  `),
  idea: decoded(String.raw`Das Moment $M = F \cdot l \cdot \sin\theta$ wächst mit dem Hebelarm.\nBei $\theta = 90°$ ist es maximal. `) + 'Kraft '.repeat(150),
  highlights: ['Moment', 'Hebelarm', 'theta', 'x', 42, 'Hebelarm', '\\alpha-Winkel'],
  formulas: [decoded(String.raw`M = F \cdot l \cdot \sin\theta`), { tex: '$\\tau = \\dfrac{F}{A}$', legend: 'τ   Schubspannung\nin N/mm²' }, { tex: '' }, null, 'a', 'b', 'c'],
  steps: ['  Hebelarm   bestimmen ', 7, '', decoded(String.raw`Winkel $\beta$ messen`), 'x'.repeat(400)],
  trap: { wrong: 'Das Moment hängt nicht vom Winkel ab.', right: decoded(String.raw`Es hängt von $\sin\theta$ ab.`) },
  tip: 'Lange Hebel, kleine Kraft.',
  check: 'Wann ist das Moment null?',
  sketch: {
    caption: 'Hebel\nmit Kraft',
    items: [
      { type: 'Pfeil', from: ['50', '40'], to: { x: 50, y: 10.04 }, label: decoded(String.raw`F_{\text{res}}`), color: 'Rot' },
      { kind: 'linie', from: [-10, 40], to: [130, 40], dashdot: true, dashed: true },
      { kind: 'kreis', at: [50, 40], r: 2.25 },
      { kind: 'triangle', at: [1, 1] },
      { kind: 'feder', from: [10, 50], to: [11, 50] },
      { kind: 'Bemaßung', from: [10, 55], to: [90, 55], label: 'l' },
      { kind: 'achsen', at: [70, 30], w: 50, h: 80, x: 'φ', y: '\\omega' },
      { kind: 'moment', at: [50, 40], r: 0.5, label: decoded(String.raw`$\tau$`) },
    ],
  },
  map: null,
}

/** Un élément complet et valide de chaque sorte, tel que le contrat le décrit. */
const COMPLETE: SketchItem[] = [
  { kind: 'line', from: [10, 17], to: [40, 17], dashed: true, color: 'blue' },
  { kind: 'arrow', from: [50, 8], to: [50, 23.5], label: 'F', color: 'red' },
  { kind: 'rect', at: [12, 24], w: 76, h: 3, hatch: true, label: 'Balken', color: 'black' },
  { kind: 'circle', at: [50, 30], r: 6, label: 'S', color: 'green' },
  { kind: 'polyline', points: [[10, 50], [30, 20], [50, 50]], closed: true, color: 'black' },
  { kind: 'curve', points: [[80, 50], [85, 36], [90, 28], [96, 24]], color: 'blue' },
  { kind: 'text', at: [62, 56], text: 'σ_max = 120 N/mm²', color: 'blue' },
  { kind: 'festlager', at: [14, 27] },
  { kind: 'loslager', at: [86, 27] },
  { kind: 'einspannung', at: [8, 30], side: 'right' },
  { kind: 'moment', at: [70, 14], r: 4, ccw: false, label: 'M_b', color: 'red' },
  { kind: 'spring', from: [30, 30], to: [55, 30], label: 'c' },
  { kind: 'damper', from: [58, 30], to: [76, 30], label: 'd' },
  { kind: 'resistor', from: [30, 12], to: [55, 12], label: 'R_1' },
  { kind: 'capacitor', from: [85, 12], to: [85, 50], label: 'C' },
  { kind: 'inductor', from: [55, 12], to: [80, 12], label: 'L' },
  { kind: 'voltage_source', from: [15, 50], to: [15, 12], label: 'U_0' },
  { kind: 'current_source', from: [35, 42], to: [55, 42], label: 'I_q' },
  { kind: 'ground', at: [50, 50] },
  { kind: 'node', at: [85, 12], label: 'A' },
  { kind: 'dim', from: [14, 54], to: [50, 54], label: 'l/2' },
  { kind: 'axes', at: [20, 50], w: 60, h: 40, x: 't', y: 'v' },
]

const complete = (kind: SketchItem['kind']): SketchItem => {
  const found = COMPLETE.find((item) => item.kind === kind)
  if (!found) throw new Error(`pas d'élément complet pour ${kind}`)
  return found
}

/** Noms allemands (ou variantes) acceptés pour chaque sorte. */
const ALIASES: Array<[string, SketchItem['kind']]> = [
  ['linie', 'line'],
  ['pfeil', 'arrow'],
  ['force', 'arrow'],
  ['kraft', 'arrow'],
  ['vector', 'arrow'],
  ['rectangle', 'rect'],
  ['rechteck', 'rect'],
  ['kreis', 'circle'],
  ['polygon', 'polyline'],
  ['kurve', 'curve'],
  ['feder', 'spring'],
  ['dämpfer', 'damper'],
  ['daempfer', 'damper'],
  ['widerstand', 'resistor'],
  ['kondensator', 'capacitor'],
  ['spule', 'inductor'],
  ['spannungsquelle', 'voltage_source'],
  ['stromquelle', 'current_source'],
  ['erde', 'ground'],
  ['knoten', 'node'],
  ['bemaßung', 'dim'],
  ['bemassung', 'dim'],
  ['achsen', 'axes'],
]

/** Valeurs hostiles ou de mauvais type, glissées tour à tour dans chaque champ. */
const HOSTILE: unknown[] = [
  undefined,
  null,
  0,
  -1,
  Number.NaN,
  Number.POSITIVE_INFINITY,
  true,
  '',
  '   ',
  'x'.repeat(100_000),
  '$'.repeat(10_001),
  '\\'.repeat(1_001),
  [],
  [[[[]]]],
  {},
  { a: { b: { c: { d: {} } } } },
  [null, 42, 'x', {}, []],
  () => 'fonction',
  Symbol('s'),
  10n,
]

// ---------------------------------------------------------------------------

describe('contrat des types', () => {
  it('grille du croquis de 100 × 60, comme décrite à l’IA', () => {
    expect([GRID_W, GRID_H]).toEqual([100, 60])
  })

  it('les listes du test couvrent toutes les sortes de SketchItem et tous les champs de HandNoteContent', () => {
    expect(noKindMissing).toBe(true)
    expect(noContentKeyMissing).toBe(true)
    expect(new Set(COMPLETE.map((item) => item.kind))).toEqual(new Set(ALL_KINDS))
    expect(COMPLETE).toHaveLength(ALL_KINDS.length)
  })
})

describe('handNoteId', () => {
  it('compose « sorte:identifiant » pour une fiche et pour une carte', () => {
    expect(handNoteId('fiche', 'f1')).toBe('fiche:f1')
    expect(handNoteId('card', '9b2e-41')).toBe('card:9b2e-41')
  })

  it('une fiche et une carte de même identifiant ont deux notes distinctes', () => {
    expect(handNoteId('fiche', 'x')).not.toBe(handNoteId('card', 'x'))
  })
})

describe('digest', () => {
  it('donne les empreintes FNV-1a 32 bits de référence', () => {
    expect(digest('')).toBe('811c9dc5')
    expect(digest('a')).toBe('e40c292c')
    expect(digest('foobar')).toBe('bf9cf968')
  })

  it('rend toujours 8 caractères hexadécimaux minuscules, zéros de tête compris', () => {
    // « Biegung » tombe sur une empreinte qui commence par 0 : le remplissage est nécessaire.
    expect(digest('Biegung')).toBe('06480728')
    for (const text of ['', 'a', 'σ_b = M_b / W_b', '🙂', '\u0000\t\n', 'x'.repeat(100_000), ficheMaterial(fiche())]) {
      expect(digest(text)).toMatch(/^[0-9a-f]{8}$/)
    }
  })

  it('est stable : même texte, même empreinte, à chaque appel', () => {
    const a = digest(ficheMaterial(fiche()))
    const b = digest(ficheMaterial(fiche()))
    expect(a).toBe(b)
    expect(digest(cardMaterial(flashcard))).toBe(digest(cardMaterial({ front: flashcard.front, back: flashcard.back })))
  })

  it('change au moindre changement : chaque caractère remplacé, un caractère ajouté ou retiré', () => {
    const base = cardMaterial({ front: 'Was ist die Biegespannung σ_b?', back: 'σ_b = M_b / W_b, in N/mm²' })
    const ref = digest(base)
    for (let i = 0; i < base.length; i++) {
      const changed = base.slice(0, i) + String.fromCharCode(base.charCodeAt(i) ^ 1) + base.slice(i + 1)
      expect(digest(changed), `caractère ${i}`).not.toBe(ref)
    }
    expect(digest(`${base} `)).not.toBe(ref)
    expect(digest(base.slice(0, -1))).not.toBe(ref)
    expect(digest(base.replace('Biegespannung', 'biegespannung'))).not.toBe(ref)
  })

  it('signale une fiche modifiée, mais pas un changement de ce qui n’est pas envoyé à l’IA', () => {
    const ref = digest(ficheMaterial(fiche()))
    expect(digest(ficheMaterial(fiche({ explanation: 'Oben wird gestaucht, unten gedehnt!' })))).not.toBe(ref)
    expect(digest(ficheMaterial(fiche({ formula: '\\sigma_b = \\frac{M_b}{W_b}' })))).not.toBe(ref)
    // Les trous, les images et les dates ne font pas partie du texte envoyé.
    expect(digest(ficheMaterial(fiche({ gaps: 'tout autre chose', imageIds: [], updatedAt: '2027-01-01T00:00:00.000Z' })))).toBe(ref)
  })
})

describe('paperFor', () => {
  it.each<[LearningProfile | null, string]>([
    ['calcul', 'squared'],
    ['memoire', 'lined'],
    ['spatial', 'dots'],
    [null, 'squared'],
  ])('profil %s → papier %s', (profile, paper) => {
    expect(paperFor(profile)).toBe(paper)
  })
})

describe('ficheMaterial', () => {
  it('met chaque rubrique sous son libellé allemand, dans l’ordre de la fiche, formule entre $…$', () => {
    expect(ficheMaterial(fiche())).toBe(
      [
        'Titel:',
        'Biegespannung',
        '',
        'Wofür:',
        'Festigkeitsnachweis eines Balkens',
        '',
        'Formel:',
        '$\\sigma_b = \\dfrac{M_b}{W_b}$',
        '',
        'Symbole:',
        'σ_b — Biegespannung in N/mm²',
        'M_b — Biegemoment in Nmm',
        '',
        'Herleitung:',
        'Aus dem linearen Spannungsverlauf über die Höhe',
        '',
        'Erklärung:',
        'Oben wird gestaucht, unten gedehnt.',
        '',
        'Analogie:',
        'Wie ein Sprungbrett',
        '',
        'Rechenweg:',
        '1. Lagerkräfte',
        '2. Momentenverlauf',
        '3. σ_b berechnen',
      ].join('\n'),
    )
  })

  it('omet les rubriques vides ou faites d’espaces', () => {
    const text = ficheMaterial(fiche({ purpose: '', symbols: '  \n\t ', derivation: '', analogy: ' ' }))
    expect(text).not.toMatch(/Wofür|Symbole|Herleitung|Analogie/)
    expect(text.split('\n\n').map((block) => block.split(':')[0])).toEqual(['Titel', 'Formel', 'Erklärung', 'Rechenweg'])
  })

  it('retire les espaces autour de la formule, et omet une formule vide (jamais « $$ »)', () => {
    expect(ficheMaterial(fiche({ formula: '   F = m \\cdot a  \n' }))).toContain('Formel:\n$F = m \\cdot a$\n\nSymbole:')
    const empty = ficheMaterial(fiche({ formula: '  \n ' }))
    expect(empty).not.toContain('Formel')
    expect(empty).not.toContain('$$')
  })

  it('garde les lignes d’une rubrique et retire seulement les espaces autour', () => {
    expect(ficheMaterial(fiche({ purpose: '', formula: '', symbols: '', derivation: '', explanation: '', analogy: '', steps: '\n  1. A\n2. B  \n' }))).toBe(
      'Titel:\nBiegespannung\n\nRechenweg:\n1. A\n2. B',
    )
  })

  it('une fiche réduite à son titre donne une seule rubrique', () => {
    const only = fiche({ purpose: '', formula: '', symbols: '', derivation: '', explanation: '', analogy: '', steps: '' })
    expect(ficheMaterial(only)).toBe('Titel:\nBiegespannung')
  })

  it('n’envoie ni les trous, ni les identifiants, ni les images', () => {
    const text = ficheMaterial(fiche({ gaps: 'GEHEIMNIS', id: 'ID-123', imageIds: ['IMG-9'] }))
    expect(text).not.toMatch(/GEHEIMNIS|ID-123|IMG-9|tm2/)
  })
})

describe('cardMaterial', () => {
  it('écrit la question puis la réponse, sans espaces autour, lignes intérieures gardées', () => {
    expect(cardMaterial(flashcard)).toBe('Frage:\nWas ist $\\sigma_b$?\n\nAntwort:\nDie Biegespannung.\nFR : la contrainte de flexion')
  })

  it('ne dépend que du recto et du verso', () => {
    const other: Flashcard = { ...flashcard, id: 'autre', subjectId: 'elt', suspended: true, imageId: 'img2' }
    expect(cardMaterial({ front: flashcard.front, back: flashcard.back })).toBe(cardMaterial(other))
  })
})

describe('cleanText', () => {
  it('rend une chaîne vide pour tout ce qui n’est pas du texte', () => {
    for (const value of [undefined, null, 42, {}, [], true, ['texte']]) expect(cleanText(value, 100)).toBe('')
  })

  it('replie espaces, tabulations et retours à la ligne en une seule espace, sans espace autour', () => {
    expect(cleanText('  Erste Zeile\n\n   zweite\tZeile  \r\n', 100)).toBe('Erste Zeile zweite Zeile')
    // Hors formule, une tabulation reste une espace.
    expect(cleanText(decoded(String.raw`Text\tweiter`), 100)).toBe('Text weiter')
  })

  it('répare les commandes KaTeX abîmées par le JSON avant de replier les espaces', () => {
    const received = decoded(String.raw`Winkel $\theta$, Bruch $\frac{a}{b}$, $\beta$, $\rho$ und $\nu$`)
    expect(received).toContain('\t') // la tabulation du JSON
    expect(cleanText(received, 200)).toBe(String.raw`Winkel $\theta$, Bruch $\frac{a}{b}$, $\beta$, $\rho$ und $\nu$`)
  })

  it('laisse intact un texte déjà propre', () => {
    const ok = 'Es gilt $\\sigma = \\dfrac{F}{A}$ für den Zugstab.'
    expect(cleanText(ok, 200)).toBe(ok)
  })

  it('ne coupe pas un texte de exactement max caractères', () => {
    expect(cleanText('abcde', 5)).toBe('abcde')
  })

  it('coupe à max caractères, sans espace finale, et ajoute « … »', () => {
    expect(cleanText('abc def ghi', 5)).toBe('abc d…')
    expect(cleanText('abc def ghi', 4)).toBe('abc…')
  })

  it('ne laisse pas de formule ouverte quand la coupe tombe dedans', () => {
    expect(cleanText('Es gilt $a+b=c$ immer', 12)).toBe('Es gilt…')
    // La formule complète reste, celle qui est coupée part.
    expect(cleanText('Es gilt $a+b=c$ und $d$ immer', 21)).toBe('Es gilt $a+b=c$ und…')
  })

  it('pour toute longueur de coupe : début du texte, nombre pair de $, max + 1 caractères au plus', () => {
    const text = 'Es gilt $\\sigma = \\dfrac{F}{A}$ und $M_b = F \\cdot l$, also $W_b = \\dfrac{b h^2}{6}$ für Rechtecke.'
    for (let max = 1; max <= text.length + 2; max++) {
      const out = cleanText(text, max)
      if (max >= text.length) {
        expect(out).toBe(text)
        continue
      }
      expect(out.endsWith('…'), `max ${max}`).toBe(true)
      expect(out.length, `max ${max}`).toBeLessThanOrEqual(max + 1)
      expect(dollars(out) % 2, `max ${max} : ${out}`).toBe(0)
      expect(text.startsWith(out.slice(0, -1)), `max ${max}`).toBe(true)
    }
  })

  it('une formule seule plus longue que max part entière : il ne reste que « … »', () => {
    expect(cleanText(`$${'a'.repeat(200)}$`, 100)).toBe('…')
  })

  it('ne laisse pas non plus ouverte une formule $$…$$ coupée', () => {
    // Avant correction : « Es gilt $$a+b… » (deux dollars, nombre pair : la coupe ne voit rien).
    expect(cleanText('Es gilt $$a+b=c$$ immer', 13)).toBe('Es gilt…')
  })

  it('ne laisse pas de formule ouverte quand elle contient un dollar échappé \\$', () => {
    // Avant correction : « Kosten $K = 5\,\… » : la coupe recule jusqu'au « \$ » et garde le « $ » ouvrant.
    expect(cleanText('Kosten $K = 5\\,\\$ \\cdot n$ pro Teil', 17)).toBe('Kosten…')
  })

  it('virgule décimale dans une formule : « 0,63 » devient « 0{,}63 » (sinon KaTeX écrit « 0, 63 »)', () => {
    expect(cleanText('Nach $\\tau$ gilt $u_C = 0,63 \\cdot U_0$.', 200)).toBe('Nach $\\tau$ gilt $u_C = 0{,}63 \\cdot U_0$.')
    expect(cleanText('$$R = 4,7\\,\\mathrm{k\\Omega}$$', 200)).toBe('$$R = 4{,}7\\,\\mathrm{k\\Omega}$$')
    expect(cleanText('$x = 1,2,3$', 200)).toBe('$x = 1{,}2{,}3$')
  })

  it('virgule hors formule, ou entre autre chose que deux chiffres : inchangée', () => {
    expect(cleanText('Werte 1,5 und 2,5 kN', 200)).toBe('Werte 1,5 und 2,5 kN')
    expect(cleanText('Punkt $P(x, y)$ und $f(a,b)$, Index $x_{i,j}$', 200)).toBe('Punkt $P(x, y)$ und $f(a,b)$, Index $x_{i,j}$')
    expect(cleanText('Kosten 5,50 \\$ und $F$', 200)).toBe('Kosten 5,50 \\$ und $F$')
  })

  it('formule en bloc $$…$$ : barres obliques perdues dans le JSON remises, comme dans $…$', () => {
    // « \frac » lu par le JSON comme saut de page + « rac » (avant correction : « σ = racFA » à l'écran).
    expect(cleanText('Formel $$\\sigma = \frac{F}{A}$$ und $\theta$', 200)).toBe('Formel $$\\sigma = \\frac{F}{A}$$ und $\\theta$')
    // Le texte hors formule n'est pas touché : un vrai retour à la ligne y devient une espace.
    expect(cleanText('Satz eins.\nNeuer Satz $\nu$', 200)).toBe('Satz eins. Neuer Satz $\\nu$')
  })

  it('hors formule, une lettre grecque écrite en commande devient son caractère, même coupée par le JSON', () => {
    // Avant correction : « au: Schubspannung in MPa; \sigma: Normalspannung; ho: Dichte; u: Querkontraktionszahl ».
    const legend = decoded(String.raw`\tau: Schubspannung in MPa; \sigma: Normalspannung; \rho: Dichte; \nu: Querkontraktionszahl`)
    expect(legend).toContain('\t')
    expect(cleanText(legend, 200)).toBe('τ: Schubspannung in MPa; σ: Normalspannung; ρ: Dichte; ν: Querkontraktionszahl')
    expect(cleanText(decoded(String.raw`\theta ist der Winkel, \Delta l die Längenänderung`), 200)).toBe('θ ist der Winkel, Δ l die Längenänderung')
    // JSON bien échappé : la barre est là, la commande devient aussi le caractère.
    expect(cleanText('\\tau \\leq \\tau_{zul}', 200)).toBe('τ ≤ τ_{zul}')
  })

  it('hors formule, une autre commande coupée retrouve sa barre, et le reste n’est pas touché', () => {
    expect(cleanText(decoded(String.raw`Bruch \frac{a}{b} und \text{x}`), 200)).toBe('Bruch \\frac{a}{b} und \\text{x}')
    // Commande inconnue, mot normal après une tabulation ou un retour à la ligne, dollar échappé : inchangés.
    expect(cleanText('\\foo und\tauch\nund \\\\sigma', 200)).toBe('\\foo und auch und \\\\sigma')
    expect(cleanText('Kosten 5 \\$, $\\tau$ und \\tau', 200)).toBe('Kosten 5 \\$, $\\tau$ und τ')
    // Une deuxième lecture ne change plus rien.
    for (const text of ['\tau und \\frac', 'a\nb', decoded(String.raw`\rho_W \cdot g`)]) {
      const once = cleanText(text, 200)
      expect(cleanText(once, 200), JSON.stringify(text)).toBe(once)
    }
  })

  it('virgule décimale : une deuxième lecture ne change plus rien', () => {
    for (const text of ['$u = 0,63 U_0$', '$$0,5 \\cdot 1,25$$ und $3,0$', 'Text 1,5 $a$ $2,5$']) {
      const once = cleanText(text, 200)
      expect(cleanText(once, 200), text).toBe(once)
    }
  })
})

describe('cleanTex', () => {
  it('rend une chaîne vide pour tout ce qui n’est pas du texte', () => {
    for (const value of [undefined, null, 3.14, {}, ['x^2']]) expect(cleanTex(value)).toBe('')
  })

  it('retire les dollars, simples ou doubles', () => {
    expect(cleanTex('$x^2$')).toBe('x^2')
    expect(cleanTex('$$\\int_0^l M(x)\\,dx$$')).toBe('\\int_0^l M(x)\\,dx')
  })

  it('virgule décimale : « 0,63 » devient « 0{,}63 », une seule fois', () => {
    expect(cleanTex('u_C(\\tau) = 0,63 \\cdot U_0')).toBe('u_C(\\tau) = 0{,}63 \\cdot U_0')
    expect(cleanTex(cleanTex('u_C(\\tau) = 0,63 \\cdot U_0'))).toBe('u_C(\\tau) = 0{,}63 \\cdot U_0')
    expect(cleanTex('f(x, y) = x_{i,j}')).toBe('f(x, y) = x_{i,j}')
  })

  it('decimalComma seule : chiffre, virgule, chiffre', () => {
    expect(decimalComma('0,63')).toBe('0{,}63')
    expect(decimalComma('0{,}63')).toBe('0{,}63')
    expect(decimalComma('a,b 1, 2 ,3')).toBe('a,b 1, 2 ,3')
    expect(decimalComma('')).toBe('')
  })

  it('répare les commandes abîmées par le JSON (\\frac, \\theta, \\beta, \\rho, \\nu)', () => {
    expect(cleanTex(decoded(String.raw`\frac{a}{b}`))).toBe(String.raw`\frac{a}{b}`)
    expect(cleanTex(decoded(String.raw`\theta + \beta + \rho + \nu`))).toBe(String.raw`\theta + \beta + \rho + \nu`)
  })

  it('replie les espaces et les retire autour', () => {
    expect(cleanTex('  a \n  =   b ')).toBe('a = b')
  })

  it('borne la formule à HANDNOTE_LIMITS.tex caractères', () => {
    expect(cleanTex('x'.repeat(1000))).toHaveLength(L.tex)
  })
})

describe('plainLabel', () => {
  it('rend une chaîne vide pour tout ce qui n’est pas du texte', () => {
    for (const value of [undefined, null, 7, {}, ['F']]) expect(plainLabel(value, 24)).toBe('')
  })

  it('écrit les lettres grecques et les symboles usuels en caractères', () => {
    expect(plainLabel('\\alpha', 24)).toBe('α')
    expect(plainLabel('\\Delta T', 24)).toBe('Δ T')
    expect(plainLabel('\\sigma_{max}', 24)).toBe('σ_{max}')
    expect(plainLabel('\\omega t + \\varphi', 24)).toBe('ω t + φ')
    expect(plainLabel('a \\cdot b \\leq c \\pm \\infty', 48)).toBe('a · b ≤ c ± ∞')
  })

  it('retrouve les commandes abîmées par le JSON (tabulation, saut de page, retour arrière, \\n, \\r)', () => {
    expect(plainLabel(decoded(String.raw`\tau`), 24)).toBe('τ')
    expect(plainLabel(decoded(String.raw`\theta`), 24)).toBe('θ')
    expect(plainLabel(decoded(String.raw`\beta`), 24)).toBe('β')
    expect(plainLabel(decoded(String.raw`\nu`), 24)).toBe('ν')
    expect(plainLabel(decoded(String.raw`\rho`), 24)).toBe('ρ')
    expect(plainLabel(decoded(String.raw`\nabla \times`), 24)).toBe('∇ ×')
  })

  it('déballe \\text{…}, \\mathrm{…}, \\mathbf{…}, \\operatorname{…}', () => {
    expect(plainLabel('\\text{max}', 24)).toBe('max')
    expect(plainLabel('F_{\\text{res}}', 24)).toBe('F_{res}')
    expect(plainLabel('\\mathrm{d}x', 24)).toBe('dx')
    expect(plainLabel('\\mathbf{F}', 24)).toBe('F')
    expect(plainLabel('\\operatorname {sin} \\varphi', 24)).toBe('sin φ')
  })

  it('retire les dollars et les barres obliques restantes ; une commande inconnue devient son nom', () => {
    expect(plainLabel('$F_A$', 24)).toBe('F_A')
    expect(plainLabel('$\\sigma$ in N/mm²', 24)).toBe('σ in N/mm²')
    expect(plainLabel('100\\%', 24)).toBe('100%')
    expect(plainLabel('\\{x\\}', 24)).toBe('{x}')
    expect(plainLabel('\\foo', 24)).toBe('foo')
  })

  it('replie les espaces', () => {
    expect(plainLabel('  F \n   A  ', 24)).toBe('F A')
  })

  it('borne la longueur à max, « … » compris', () => {
    expect(plainLabel('abcde', 5)).toBe('abcde')
    expect(plainLabel('abc defghij', 5)).toBe('abc…')
    expect(plainLabel('Knotenpunkt mit sehr langem Namen', 24)).toBe('Knotenpunkt mit sehr la…')
    for (const text of ['Leichtmetalle (Al, Ti) und Magnesium', '\\sigma_{max} \\cdot \\text{Querschnitt} \\leq R_e', 'x'.repeat(500)]) {
      for (let max = 1; max <= 40; max++) expect(plainLabel(text, max).length, `${text} / ${max}`).toBeLessThanOrEqual(max)
    }
  })

  it('une commande au nom d’une propriété d’objet (\\valueOf, \\constructor) devient son nom, comme les autres', () => {
    // Avant correction : « function valueOf() { [native code] } » (recherche dans un objet qui hérite de Object.prototype).
    expect(plainLabel('\\valueOf', 48)).toBe('valueOf')
    expect(plainLabel('\\constructor', 48)).toBe('constructor')
  })

  it('vrai retour à la ligne ou tabulation dans une légende : une espace, pas une commande inventée', () => {
    // Avant correction : « neutralenFaser », « WerkstoffenEinteilung », « ZugtDruck ».
    expect(plainLabel('neutrale\nFaser', 48)).toBe('neutrale Faser')
    expect(plainLabel('Werkstoffe\r\nEinteilung', 48)).toBe('Werkstoffe Einteilung')
    expect(plainLabel('Zug\tDruck', 48)).toBe('Zug Druck')
    expect(plainLabel('kubisch-\nraumzentriert', 48)).toBe('kubisch-raumzentriert')
    expect(plainLabel('a\n1', 48)).toBe('a 1')
  })

  it('commande coupée par le JSON (caractère de contrôle + lettres) : rétablie seulement si elle existe', () => {
    expect(plainLabel('\theta_1', 24)).toBe('θ_1')
    expect(plainLabel('\nabla \\cdot E', 24)).toBe('∇ · E')
    expect(plainLabel('\tau = \nu', 24)).toBe('τ = ν')
    expect(plainLabel('\beta', 24)).toBe('β')
    expect(plainLabel('\text{Lager}', 24)).toBe('Lager')
  })

  it('espacements LaTeX : une espace (« 1\\,000 N » ne devient jamais « 1,000 N », qui vaut 1 en allemand)', () => {
    expect(plainLabel('F = 1\\,000 N', 24)).toBe('F = 1 000 N')
    expect(plainLabel('E \\approx 210\\,000 N/mm^2', 48)).toBe('E ≈ 210 000 N/mm^2')
    expect(plainLabel('a\\;b\\:c\\ d\\!e', 24)).toBe('a b c de')
  })

  it('coupe sans séparer une paire de substitution (pas de « � » avant « … »)', () => {
    const label = plainLabel(`${'a'.repeat(22)}𝐹𝐹𝐹`, 24)
    expect(label.endsWith('…')).toBe(true)
    expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(label)).toBe(false)
    const title = cleanText(`${'b'.repeat(119)}😀 und mehr`, 120)
    expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(title)).toBe(false)
    expect(title).toBe(`${'b'.repeat(119)}…`)
  })
})

describe('labelParts', () => {
  it('place en indice ou en exposant ce qui suit « _ » ou « ^ »', () => {
    expect(labelParts('F_A')).toEqual([
      { text: 'F', pos: 'base' },
      { text: 'A', pos: 'sub' },
    ])
    expect(labelParts('M_{max}')).toEqual([
      { text: 'M', pos: 'base' },
      { text: 'max', pos: 'sub' },
    ])
    expect(labelParts('x^2')).toEqual([
      { text: 'x', pos: 'base' },
      { text: '2', pos: 'sup' },
    ])
    expect(labelParts('σ_{b,max}')).toEqual([
      { text: 'σ', pos: 'base' },
      { text: 'b,max', pos: 'sub' },
    ])
  })

  it('sans accolades, l’indice va jusqu’à la fin du mot (lettres et chiffres, accents compris)', () => {
    expect(labelParts('R_12 Ω')).toEqual([
      { text: 'R', pos: 'base' },
      { text: '12', pos: 'sub' },
      { text: ' Ω', pos: 'base' },
    ])
    expect(labelParts('σ_ü')).toEqual([
      { text: 'σ', pos: 'base' },
      { text: 'ü', pos: 'sub' },
    ])
    expect(labelParts('F_A + F_B = 0')).toEqual([
      { text: 'F', pos: 'base' },
      { text: 'A', pos: 'sub' },
      { text: ' + F', pos: 'base' },
      { text: 'B', pos: 'sub' },
      { text: ' = 0', pos: 'base' },
    ])
    expect(labelParts('mm^2')).toEqual([
      { text: 'mm', pos: 'base' },
      { text: '2', pos: 'sup' },
    ])
  })

  it('indice double avec virgule collée (« σ_b,max ») tout entier en indice, comme $\\sigma_{b,max}$', () => {
    // Avant correction : σ<sub>b</sub>,max — notation employée par Gemini dans les deux essais réels de TM2.
    expect(labelParts('σ_b,max = M_b,max / W_b')).toEqual([
      { text: 'σ', pos: 'base' },
      { text: 'b,max', pos: 'sub' },
      { text: ' = M', pos: 'base' },
      { text: 'b,max', pos: 'sub' },
      { text: ' / W', pos: 'base' },
      { text: 'b', pos: 'sub' },
    ])
    expect(labelParts('F_1,2')).toEqual([
      { text: 'F', pos: 'base' },
      { text: '1,2', pos: 'sub' },
    ])
  })

  it('une virgule qui sépare deux grandeurs reste dans le texte', () => {
    const deux = (a: string, sep: string, b: string) => [
      { text: a, pos: 'base' },
      { text: 'A', pos: 'sub' },
      { text: `${sep}${b}`, pos: 'base' },
      { text: 'B', pos: 'sub' },
    ]
    expect(labelParts('F_A, F_B')).toEqual(deux('F', ', ', 'F'))
    expect(labelParts('F_A,F_B')).toEqual(deux('F', ',', 'F'))
    expect(labelParts('σ_A,σ_B')).toEqual(deux('σ', ',', 'σ'))
    // Minuscule suivie de son propre indice : nouvelle grandeur, pas la suite de l'indice.
    expect(labelParts('σ_x,σ_y')).toEqual([
      { text: 'σ', pos: 'base' },
      { text: 'x', pos: 'sub' },
      { text: ',σ', pos: 'base' },
      { text: 'y', pos: 'sub' },
    ])
    expect(labelParts('M_b, dann')).toEqual([
      { text: 'M', pos: 'base' },
      { text: 'b', pos: 'sub' },
      { text: ', dann', pos: 'base' },
    ])
  })

  it('retire les accolades restantes, même non fermées ou vides', () => {
    expect(labelParts('{F}_A')).toEqual([
      { text: 'F', pos: 'base' },
      { text: 'A', pos: 'sub' },
    ])
    expect(labelParts('M_{max')).toEqual([
      { text: 'M', pos: 'base' },
      { text: 'max', pos: 'sub' },
    ])
    expect(labelParts('a_{}b')).toEqual([{ text: 'a_b', pos: 'base' }])
  })

  it('un « _ » ou un « ^ » final, ou suivi d’une espace, reste du texte', () => {
    expect(labelParts('x_')).toEqual([{ text: 'x_', pos: 'base' }])
    expect(labelParts('a^')).toEqual([{ text: 'a^', pos: 'base' }])
    expect(labelParts('a_ b')).toEqual([{ text: 'a_ b', pos: 'base' }])
  })

  it('un texte vide ne donne aucun morceau ; aucun morceau n’est vide ; le texte est conservé', () => {
    expect(labelParts('')).toEqual([])
    for (const label of ['F_A', 'σ_{max} = 120 N/mm^2', 'U_0 + u_C(t)', 'a_b_c', 'Lager A', 'x^{n+1}']) {
      const parts = labelParts(label)
      for (const part of parts) expect(part.text.length).toBeGreaterThan(0)
      expect(parts.map((p) => p.text).join('')).toBe(label.replace(/[_^](?=[\p{L}\p{N}{])/gu, '').replace(/[{}]/g, ''))
    }
  })
})

describe('markTerms', () => {
  it('jamais dans un indice ou un exposant (« σ_Zug », « x^{Druck} ») : l’indice resterait cassé à l’écran', () => {
    expect(markTerms('σ_Zug > 0, σ_Druck < 0', ['Zug', 'Druck'])).toEqual([{ text: 'σ_Zug > 0, σ_Druck < 0', mark: false }])
    expect(markTerms('x^{Druck} und Druck', ['Druck'])).toEqual([
      { text: 'x^{Druck} und ', mark: false },
      { text: 'Druck', mark: true },
    ])
    // Le terme écrit en entier, indice compris, reste surlignable.
    expect(markTerms('Die Spannung σ_Zug', ['σ_Zug'])).toEqual([
      { text: 'Die Spannung ', mark: false },
      { text: 'σ_Zug', mark: true },
    ])
    // Indice avec virgule collée (« σ_b,max ») : jamais coupé par le surlignage.
    expect(markTerms('σ_b,max = M_b,max / W_b', ['max'])).toEqual([{ text: 'σ_b,max = M_b,max / W_b', mark: false }])
    expect(markTerms('Mit σ_b,max vergleichen', ['σ_b'])).toEqual([
      { text: 'Mit ', mark: false },
      { text: 'σ_b,max', mark: true },
      { text: ' vergleichen', mark: false },
    ])
    // Hors indice, une virgule suivie d'une espace ne change rien, et un mot ne prend pas la suite d'une virgule collée.
    expect(markTerms('Kraft, Moment', ['Moment'])).toEqual([
      { text: 'Kraft, ', mark: false },
      { text: 'Moment', mark: true },
    ])
    expect(markTerms('Kraft,dann', ['Kraft'])).toEqual([
      { text: 'Kraft', mark: true },
      { text: ',dann', mark: false },
    ])
  })

  it('un texte vide ne donne rien ; sans terme utilisable, tout le texte est non surligné', () => {
    expect(markTerms('', ['Kraft'])).toEqual([])
    expect(markTerms('Die Kraft', [])).toEqual([{ text: 'Die Kraft', mark: false }])
    // Un terme d'un seul caractère (ou d'espaces) est ignoré.
    expect(markTerms('Die Kraft F', ['F', '  ', ''])).toEqual([{ text: 'Die Kraft F', mark: false }])
  })

  it('trouve le terme sans tenir compte de la casse (accents compris)', () => {
    expect(markTerms('Die spannung steigt', ['Spannung'])).toEqual([
      { text: 'Die ', mark: false },
      { text: 'spannung', mark: true },
      { text: ' steigt', mark: false },
    ])
    expect(markTerms('Ölstand prüfen', ['öl'])).toEqual([
      { text: 'Ölstand', mark: true },
      { text: ' prüfen', mark: false },
    ])
  })

  it('seulement en début de mot, et jusqu’à la fin du mot', () => {
    expect(markTerms('Biegespannung', ['spannung'])).toEqual([{ text: 'Biegespannung', mark: false }])
    expect(markTerms('2Spannung Spannung', ['Spannung'])).toEqual([
      { text: '2Spannung ', mark: false },
      { text: 'Spannung', mark: true },
    ])
    expect(markTerms('Die Spannungen wachsen', ['Spannung'])).toEqual([
      { text: 'Die ', mark: false },
      { text: 'Spannungen', mark: true },
      { text: ' wachsen', mark: false },
    ])
  })

  it('plusieurs termes et plusieurs occurrences', () => {
    expect(markTerms('Kraft F und Moment M: die kraft wirkt', ['Kraft', 'moment'])).toEqual([
      { text: 'Kraft', mark: true },
      { text: ' F und ', mark: false },
      { text: 'Moment', mark: true },
      { text: ' M: die ', mark: false },
      { text: 'kraft', mark: true },
      { text: ' wirkt', mark: false },
    ])
  })

  it('les caractères spéciaux du terme sont pris à la lettre', () => {
    expect(markTerms('axb a.b', ['a.b'])).toEqual([
      { text: 'axb ', mark: false },
      { text: 'a.b', mark: true },
    ])
    expect(markTerms('Die F(x)-Kurve und Fax', ['F(x)'])).toEqual([
      { text: 'Die ', mark: false },
      { text: 'F(x)', mark: true },
      { text: '-Kurve und Fax', mark: false },
    ])
  })

  it('un terme de plusieurs mots accepte n’importe quelle suite d’espaces', () => {
    expect(markTerms('der neutralen Faser und der neutrale  Faser', ['neutrale Faser'])).toEqual([
      { text: 'der neutralen Faser und der ', mark: false },
      { text: 'neutrale  Faser', mark: true },
    ])
  })

  it('les morceaux recollés redonnent le texte ; ni morceau vide, ni deux morceaux non surlignés de suite', () => {
    const text = 'Spannung, Biegespannung und Spannungen: die SPANNUNG im Querschnitt.'
    for (const terms of [['Spannung'], ['quer', 'spannung'], ['x'], ['Spannung', 'Spannung', 'im']]) {
      const parts = markTerms(text, terms)
      expect(parts.map((p) => p.text).join('')).toBe(text)
      parts.forEach((p, i) => {
        expect(p.text.length).toBeGreaterThan(0)
        if (i > 0 && !p.mark) expect(parts[i - 1]?.mark).toBe(true)
      })
    }
  })
})

describe('parseSketchItem', () => {
  it.each(COMPLETE.map((item) => [item.kind, item] as const))('%s : un élément complet et valide est gardé à l’identique', (_kind, item) => {
    expect(parseSketchItem(item)).toStrictEqual(item)
  })

  it.each(COMPLETE.map((item) => [item.kind, item] as const))('%s : la sorte peut venir du champ « type »', (_kind, item) => {
    const { kind, ...rest } = item
    expect(parseSketchItem({ type: kind, ...rest })).toStrictEqual(item)
  })

  it.each(ALIASES)('alias allemand « %s » → %s', (alias, kind) => {
    const item = complete(kind)
    expect(parseSketchItem({ ...item, kind: alias })).toStrictEqual(item)
  })

  it('le nom de la sorte ignore la casse et les espaces autour', () => {
    expect(parseSketchItem({ ...complete('arrow'), kind: ' Pfeil ' })).toStrictEqual(complete('arrow'))
    expect(parseSketchItem({ ...complete('resistor'), kind: 'WIDERSTAND' })).toStrictEqual(complete('resistor'))
    expect(parseSketchItem({ ...complete('damper'), kind: 'Dämpfer' })).toStrictEqual(complete('damper'))
    expect(parseSketchItem({ ...complete('dim'), type: 'Bemaßung', kind: undefined })).toStrictEqual(complete('dim'))
  })

  it('« kind » l’emporte sur « type »', () => {
    expect(parseSketchItem({ kind: 'line', type: 'circle', from: [0, 0], to: [10, 0], at: [5, 5], r: 3 })).toStrictEqual({ kind: 'line', from: [0, 0], to: [10, 0] })
  })

  it('rejette une sorte inconnue, absente, ou au nom d’une propriété d’objet', () => {
    const everything = { at: [10, 10], from: [0, 0], to: [50, 50], points: [[0, 0], [9, 9]], w: 5, h: 5, r: 5, text: 'x', side: 'left' }
    for (const kind of ['triangle', 'Linie2', 'voltage source', '', '   ', 42, null, undefined, 'constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
      expect(parseSketchItem({ ...everything, kind }), String(kind)).toBeNull()
    }
    expect(parseSketchItem(everything)).toBeNull()
  })

  it('rejette ce qui n’est pas un objet', () => {
    for (const raw of [null, undefined, 'line', 42, true, [], [{ kind: 'line', from: [0, 0], to: [9, 9] }]]) expect(parseSketchItem(raw)).toBeNull()
  })

  it('lit les points en [x, y], en {x, y} ou en chaînes numériques ; un troisième nombre est ignoré', () => {
    expect(parseSketchItem({ kind: 'line', from: { x: 10, y: 20 }, to: ['30', ' 20 '] })).toStrictEqual({ kind: 'line', from: [10, 20], to: [30, 20] })
    expect(parseSketchItem({ kind: 'node', at: { x: '12.5', y: '7' } })).toStrictEqual({ kind: 'node', at: [12.5, 7] })
    expect(parseSketchItem({ kind: 'curve', points: [[0, 0], { x: 5, y: 5 }, ['10', '0']] })).toStrictEqual({ kind: 'curve', points: [[0, 0], [5, 5], [10, 0]] })
    expect(parseSketchItem({ kind: 'ground', at: [10, 20, 30] })).toStrictEqual({ kind: 'ground', at: [10, 20] })
  })

  it('un point illisible fait rejeter l’élément', () => {
    const bad: unknown[] = [[10], '10,20', { x: 10 }, [Number.NaN, 5], [Number.POSITIVE_INFINITY, 5], ['', 5], ['abc', 5], [true, 5], [[1], 5], { x: { x: 1 }, y: 2 }, null, undefined]
    for (const p of bad) {
      expect(parseSketchItem({ kind: 'node', at: p }), JSON.stringify(p)).toBeNull()
      expect(parseSketchItem({ kind: 'line', from: p, to: [50, 50] }), JSON.stringify(p)).toBeNull()
      expect(parseSketchItem({ kind: 'resistor', from: [0, 0], to: p }), JSON.stringify(p)).toBeNull()
    }
  })

  it('ramène dans la grille un point qui dépasse de OUTSIDE_TOLERANCE au plus, arrondi au dixième ; l’écarte au-delà', () => {
    expect(parseSketchItem({ kind: 'node', at: [12.34, 5.67] })).toStrictEqual({ kind: 'node', at: [12.3, 5.7] })
    expect(parseSketchItem({ kind: 'node', at: ['33.333', '44.449'] })).toStrictEqual({ kind: 'node', at: [33.3, 44.4] })
    expect(parseSketchItem({ kind: 'node', at: [-OUTSIDE_TOLERANCE, GRID_H + OUTSIDE_TOLERANCE] })).toStrictEqual({ kind: 'node', at: [0, GRID_H] })
    expect(parseSketchItem({ kind: 'node', at: [-0.04, 10] })).toStrictEqual({ kind: 'node', at: [0, 10] })
    expect(Object.is((parseSketchItem({ kind: 'node', at: [-0.04, 10] }) as { at: number[] }).at[0], 0)).toBe(true)
    expect(parseSketchItem({ kind: 'node', at: [-OUTSIDE_TOLERANCE - 0.1, 30] })).toBeNull()
    // Cercle tout entier hors du cadre : écarté plutôt que dessiné à moitié sur le bord.
    expect(parseSketchItem({ kind: 'circle', at: [150, 30], r: 5 })).toBeNull()
    const r = prng(42)
    for (let i = 0; i < 500; i++) {
      const x = num(r, -20, GRID_W + 20)
      const y = num(r, -20, GRID_H + 20)
      const rx = Math.round(x * 10) / 10
      const ry = Math.round(y * 10) / 10
      const near = rx >= -OUTSIDE_TOLERANCE && rx <= GRID_W + OUTSIDE_TOLERANCE && ry >= -OUTSIDE_TOLERANCE && ry <= GRID_H + OUTSIDE_TOLERANCE
      const item = parseSketchItem({ kind: 'node', at: [x, y] })
      expect(item?.kind ?? null, `${x}, ${y}`).toBe(near ? 'node' : null)
      if (item) expectValidItem(item)
    }
  })

  it('trait ou force qui sort du cadre : découpé par le cadre, direction gardée', () => {
    expect(parseSketchItem({ kind: 'line', from: [-20, -5], to: [150, 99] })).toStrictEqual({ kind: 'line', from: [0, 7.2], to: [86.3, GRID_H] })
    // Force à 45° dont la queue dépasse à gauche : elle reste à 45° (ramenée au bord, elle passait à 58°).
    expect(parseSketchItem({ kind: 'arrow', from: [-6, 6], to: [10, 22], label: 'F' })).toStrictEqual({ kind: 'arrow', from: [0, 12], to: [10, 22], label: 'F' })
    // Cote et composant ne sont pas raccourcis : ramenés au bord dans la tolérance, écartés au-delà.
    expect(parseSketchItem({ kind: 'dim', from: [-3, 50], to: [50, 50], label: 'l' })).toStrictEqual({ kind: 'dim', from: [0, 50], to: [50, 50], label: 'l' })
    expect(parseSketchItem({ kind: 'dim', from: [-10, 50], to: [50, 50], label: 'l' })).toBeNull()
    expect(parseSketchItem({ kind: 'resistor', from: [10, 10], to: [110, 10] })).toBeNull()
  })

  it('un élément entièrement hors de la grille, écrasé contre le bord, est rejeté', () => {
    expect(parseSketchItem({ kind: 'line', from: [120, 10], to: [150, 10] })).toBeNull()
    expect(parseSketchItem({ kind: 'arrow', from: [-10, 70], to: [-30, 90] })).toBeNull()
    expect(parseSketchItem({ kind: 'resistor', from: [99, 10], to: [130, 10] })).toBeNull()
  })

  it('longueur minimale : 1 pour un trait, une flèche ou une cote ; 3 pour un dipôle', () => {
    for (const kind of ['line', 'arrow', 'dim']) {
      expect(parseSketchItem({ kind, from: [10, 10], to: [10.9, 10] }), kind).toBeNull()
      expect(parseSketchItem({ kind, from: [10, 10], to: [11, 10] })?.kind).toBe(kind)
    }
    for (const kind of TWO_POLES) {
      expect(parseSketchItem({ kind, from: [10, 10], to: [12.9, 10] }), kind).toBeNull()
      expect(parseSketchItem({ kind, from: [10, 10], to: [10, 13] })?.kind).toBe(kind)
    }
  })

  it('accepte les encres en anglais ou en allemand, casse et espaces ignorées', () => {
    const pairs: Array<[string, SketchInk]> = [
      ['red', 'red'],
      ['rot', 'red'],
      [' Rot ', 'red'],
      ['BLUE', 'blue'],
      ['blau', 'blue'],
      ['green', 'green'],
      ['grün', 'green'],
      ['Grün', 'green'],
      ['gruen', 'green'],
      ['black', 'black'],
      ['schwarz', 'black'],
    ]
    for (const [color, ink] of pairs) {
      expect(parseSketchItem({ kind: 'arrow', from: [0, 0], to: [10, 0], color }), color).toStrictEqual({ kind: 'arrow', from: [0, 0], to: [10, 0], color: ink })
    }
  })

  it('ignore une couleur inconnue ou qui n’est pas du texte', () => {
    for (const color of ['purple', '#ff0000', 'rgb(255,0,0)', '', 42, null, true, ['red'], { name: 'red' }]) {
      expect(parseSketchItem({ kind: 'line', from: [0, 0], to: [10, 0], color }), String(color)).toStrictEqual({ kind: 'line', from: [0, 0], to: [10, 0] })
    }
  })

  it('pas de couleur sur les symboles normalisés : dipôles, appuis, encastrement, masse, nœud, cote, axes', () => {
    for (const kind of [...TWO_POLES, 'festlager', 'loslager', 'einspannung', 'ground', 'node', 'dim', 'axes'] as const) {
      const item = parseSketchItem({ ...complete(kind), color: 'red' })
      expect(item).toStrictEqual(complete(kind))
    }
  })

  it('ignore une couleur au nom d’une propriété d’objet (« constructor », « __proto__ »)', () => {
    // Avant correction : color = la fonction Object (ou Object.prototype), qui n'est pas une encre et ne passe pas dans IndexedDB.
    for (const color of ['constructor', '__proto__']) {
      expect(parseSketchItem({ kind: 'line', from: [0, 0], to: [10, 0], color })).toStrictEqual({ kind: 'line', from: [0, 0], to: [10, 0] })
    }
  })

  it('trait : dashdot l’emporte sur dashed, et seule la valeur true compte', () => {
    const base = { kind: 'line', from: [0, 30], to: [100, 30] }
    const out = { kind: 'line', from: [0, 30], to: [100, 30] }
    expect(parseSketchItem({ ...base, dashed: true, dashdot: true })).toStrictEqual({ ...out, dashdot: true })
    expect(parseSketchItem({ ...base, dashed: true })).toStrictEqual({ ...out, dashed: true })
    expect(parseSketchItem({ ...base, dashdot: true })).toStrictEqual({ ...out, dashdot: true })
    expect(parseSketchItem({ ...base, dashed: true, dashdot: false })).toStrictEqual({ ...out, dashed: true })
    expect(parseSketchItem({ ...base, dashed: 'true', dashdot: 1 })).toStrictEqual(out)
  })

  it('légendes nettoyées (lettres grecques, $ retirés), bornées à HANDNOTE_LIMITS.label, absentes si vides', () => {
    expect(parseSketchItem({ kind: 'arrow', from: [0, 0], to: [0, 20], label: '$\\sigma_{max}$' })).toStrictEqual({ kind: 'arrow', from: [0, 0], to: [0, 20], label: 'σ_{max}' })
    expect(parseSketchItem({ kind: 'node', at: [5, 5], label: 'Knotenpunkt mit sehr langem Namen' })).toStrictEqual({ kind: 'node', at: [5, 5], label: 'Knotenpunkt mit sehr la…' })
    for (const label of ['', '   ', '$$', 42, null, ['A']]) {
      expect(parseSketchItem({ kind: 'node', at: [5, 5], label }), String(label)).toStrictEqual({ kind: 'node', at: [5, 5] })
    }
  })

  it('une cote garde toujours une légende, vide au besoin', () => {
    expect(parseSketchItem({ kind: 'dim', from: [10, 4], to: [40, 4] })).toStrictEqual({ kind: 'dim', from: [10, 4], to: [40, 4], label: '' })
  })

  it('rectangle : largeur et hauteur d’au moins 0,3, rognées pour rester dans la grille', () => {
    expect(parseSketchItem({ kind: 'rect', at: [90, 50], w: 30, h: 30 })).toStrictEqual({ kind: 'rect', at: [90, 50], w: 10, h: 10 })
    expect(parseSketchItem({ kind: 'rect', at: [10, 10], w: '12.34', h: 0.3 })).toStrictEqual({ kind: 'rect', at: [10, 10], w: 12.3, h: 0.3 })
    for (const w of [0.29, 0, -5, 'breit', undefined, null, Number.NaN]) {
      expect(parseSketchItem({ kind: 'rect', at: [10, 10], w, h: 5 }), String(w)).toBeNull()
    }
    expect(parseSketchItem({ kind: 'rect', at: [10, 10], w: 5 })).toBeNull()
    expect(parseSketchItem({ kind: 'rect', w: 5, h: 5 })).toBeNull()
    expect(parseSketchItem({ kind: 'rect', at: [10, 10], w: 5, h: 5, hatch: 'yes' })).toStrictEqual({ kind: 'rect', at: [10, 10], w: 5, h: 5 })
  })

  it('rectangle posé sur le bord droit ou bas : jamais plus fin que 0,3 (rejeté plutôt)', () => {
    // Avant correction : { at: [100, 10], w: 0 } puis { at: [10, 59.9], h: 0.1 } : rognés sous le minimum mais gardés.
    for (const raw of [
      { kind: 'rect', at: [100, 10], w: 5, h: 5 },
      { kind: 'rect', at: [10, 59.9], w: 5, h: 5 },
    ]) {
      const item = parseSketchItem(raw)
      expect(item === null || (item.kind === 'rect' && item.w >= 0.3 && item.h >= 0.3), JSON.stringify(item)).toBe(true)
    }
  })

  it('cercle : rayon de 0,3 à 30', () => {
    expect(parseSketchItem({ kind: 'circle', at: [50, 30], r: 45 })).toStrictEqual({ kind: 'circle', at: [50, 30], r: 30 })
    expect(parseSketchItem({ kind: 'circle', at: [50, 30], r: '0.3' })).toStrictEqual({ kind: 'circle', at: [50, 30], r: 0.3 })
    expect(parseSketchItem({ kind: 'circle', at: [50, 30], r: 0.29 })).toBeNull()
    expect(parseSketchItem({ kind: 'circle', at: [50, 30] })).toBeNull()
  })

  it('polyligne et courbe : au moins 2 points lisibles, HANDNOTE_LIMITS.points au plus, points illisibles sautés', () => {
    expect(parseSketchItem({ kind: 'polyline', points: [[10, 10]] })).toBeNull()
    expect(parseSketchItem({ kind: 'polyline', points: 'x' })).toBeNull()
    expect(parseSketchItem({ kind: 'curve', points: [[10, 10], 'x', null, [20, 20]] })).toStrictEqual({ kind: 'curve', points: [[10, 10], [20, 20]] })
    // 30 points illisibles devant 30 bons : seuls les bons comptent, un sur k régulièrement, premier et dernier compris.
    const good = Array.from({ length: 30 }, (_, i) => [i * 3, i % 60])
    const parsed = parseSketchItem({ kind: 'polyline', points: [...Array.from({ length: 30 }, () => 'x'), ...good] })
    const every = Array.from({ length: L.points }, (_, i) => good[Math.round((i * (good.length - 1)) / (L.points - 1))])
    expect(parsed).toStrictEqual({ kind: 'polyline', points: every })
  })

  it('courbe de plus de HANDNOTE_LIMITS.points points : gardée sur toute sa longueur', () => {
    // Une période de sinus en 40 points, de x = 5 à x = 92,75 (avant : coupée à x = 56,8).
    const sine = Array.from({ length: 40 }, (_, i) => [5 + i * 2.25, 30 + 20 * Math.sin((i / 39) * 2 * Math.PI)])
    const item = parseSketchItem({ kind: 'curve', points: sine })
    if (item?.kind !== 'curve') throw new Error('courbe rejetée')
    expect(item.points).toHaveLength(L.points)
    expect(item.points[0]).toEqual([5, 30])
    expect(item.points.at(-1)?.[0]).toBe(92.8)
  })

  it('polyligne ou courbe dont un point sort du cadre au-delà de la tolérance : écartée', () => {
    expect(parseSketchItem({ kind: 'curve', points: [[10, 10], [50, 90], [90, 10]] })).toBeNull()
    expect(parseSketchItem({ kind: 'polyline', points: [[10, 10], [50, GRID_H + OUTSIDE_TOLERANCE], [90, 10]] })).toStrictEqual({ kind: 'polyline', points: [[10, 10], [50, GRID_H], [90, 10]] })
  })

  it('polyligne fermée seulement avec au moins 3 points ; une courbe n’est jamais fermée', () => {
    expect(parseSketchItem({ kind: 'polyline', points: [[0, 0], [10, 0]], closed: true })).toStrictEqual({ kind: 'polyline', points: [[0, 0], [10, 0]] })
    expect(parseSketchItem({ kind: 'polyline', points: [[0, 0], [10, 0], [10, 10]], closed: 'yes' })).toStrictEqual({ kind: 'polyline', points: [[0, 0], [10, 0], [10, 10]] })
    expect(parseSketchItem({ kind: 'curve', points: [[0, 0], [10, 0], [10, 10]], closed: true })).toStrictEqual({ kind: 'curve', points: [[0, 0], [10, 0], [10, 10]] })
  })

  it('texte : légende nettoyée de HANDNOTE_LIMITS.text caractères au plus, rejeté s’il est vide', () => {
    expect(parseSketchItem({ kind: 'text', at: [50, 30], text: '$\\sigma_{max}$ = 120 N/mm²' })).toStrictEqual({ kind: 'text', at: [50, 30], text: 'σ_{max} = 120 N/mm²' })
    expect(parseSketchItem({ kind: 'text', at: [50, 30], text: ' $ $ ' })).toBeNull()
    expect(parseSketchItem({ kind: 'text', at: [50, 30] })).toBeNull()
    expect(parseSketchItem({ kind: 'text', text: 'ohne Ort' })).toBeNull()
    const long = parseSketchItem({ kind: 'text', at: [50, 30], text: 'x'.repeat(100) })
    expect(long?.kind === 'text' ? long.text.length : 0).toBe(L.text)
  })

  it('appuis et masse : seul le point compte', () => {
    for (const kind of ['festlager', 'loslager', 'ground'] as const) {
      expect(parseSketchItem({ kind, at: [14, 27], label: 'A', color: 'red', r: 5 })).toStrictEqual({ kind, at: [14, 27] })
      expect(parseSketchItem({ kind })).toBeNull()
    }
  })

  it('encastrement : mur à droite pour « right » ou « rechts », à gauche sinon', () => {
    for (const side of ['right', 'rechts']) expect(parseSketchItem({ kind: 'einspannung', at: [50, 46], side })).toStrictEqual({ kind: 'einspannung', at: [50, 46], side: 'right' })
    for (const side of ['left', 'links', undefined, 'oben', 42]) {
      expect(parseSketchItem({ kind: 'einspannung', at: [50, 46], side })).toStrictEqual({ kind: 'einspannung', at: [50, 46], side: 'left' })
    }
  })

  it('moment : rayon de 1,5 à 15 (4 par défaut), sens trigonométrique sauf ccw: false', () => {
    expect(parseSketchItem({ kind: 'moment', at: [50, 30] })).toStrictEqual({ kind: 'moment', at: [50, 30], r: 4, ccw: true })
    expect(parseSketchItem({ kind: 'moment', at: [50, 30], r: 1 })).toStrictEqual({ kind: 'moment', at: [50, 30], r: 4, ccw: true })
    expect(parseSketchItem({ kind: 'moment', at: [50, 30], r: 99, ccw: false })).toStrictEqual({ kind: 'moment', at: [50, 30], r: 15, ccw: false })
    expect(parseSketchItem({ kind: 'moment', at: [50, 30], r: '1.5', ccw: true })).toStrictEqual({ kind: 'moment', at: [50, 30], r: 1.5, ccw: true })
    expect(parseSketchItem({ kind: 'moment', r: 4 })).toBeNull()
  })

  it('nœud : légende facultative', () => {
    expect(parseSketchItem({ kind: 'node', at: [85, 12] })).toStrictEqual({ kind: 'node', at: [85, 12] })
    expect(parseSketchItem({ kind: 'knoten', at: [85, 12], label: 'K_1' })).toStrictEqual({ kind: 'node', at: [85, 12], label: 'K_1' })
  })

  it('axes : longueurs d’au moins 3, axe x jusqu’au bord droit, axe y jusqu’au bord haut', () => {
    expect(parseSketchItem({ kind: 'axes', at: [80, 50], w: 40, h: 90 })).toStrictEqual({ kind: 'axes', at: [80, 50], w: 20, h: 50 })
    expect(parseSketchItem({ kind: 'axes', at: [10, 50], w: 2.9, h: 10 })).toBeNull()
    expect(parseSketchItem({ kind: 'axes', at: [10, 50], w: 10, h: 2.9 })).toBeNull()
    expect(parseSketchItem({ kind: 'axes', at: [10, 50], w: 10 })).toBeNull()
    expect(parseSketchItem({ kind: 'axes', at: [10, 50], w: 10, h: 10, x: '\\omega', y: '$|H|$' })).toStrictEqual({ kind: 'axes', at: [10, 50], w: 10, h: 10, x: 'ω', y: '|H|' })
  })

  it('axes trop près du bord haut ou droit : jamais plus courts que 3 (rejetés plutôt)', () => {
    // Avant correction : { at: [10, 2], h: 2 } puis { at: [99, 50], w: 1 } : rognés sous le minimum mais gardés.
    for (const raw of [
      { kind: 'axes', at: [10, 2], w: 20, h: 10 },
      { kind: 'axes', at: [99, 50], w: 20, h: 10 },
    ]) {
      const item = parseSketchItem(raw)
      expect(item === null || (item.kind === 'axes' && item.w >= 3 && item.h >= 3), JSON.stringify(item)).toBe(true)
    }
  })

  it('valeurs hostiles champ par champ : élément rejeté ou valide, jamais d’exception', () => {
    let kept = 0
    for (const base of COMPLETE) {
      for (const key of [...Object.keys(base), 'kind', 'type']) {
        for (const value of HOSTILE) {
          const item = parseSketchItem({ ...base, [key]: value })
          if (item) {
            kept++
            expectValidItem(item)
          }
        }
      }
    }
    expect(kept).toBeGreaterThan(0)
  }, HEAVY)
})

describe('parseSketch', () => {
  it('null sans objet, sans élément, ou sans aucun élément valide', () => {
    for (const raw of [null, undefined, 'Skizze', 42, [], [{ kind: 'line', from: [0, 0], to: [9, 9] }]]) expect(parseSketch(raw)).toBeNull()
    expect(parseSketch({ caption: 'leer' })).toBeNull()
    expect(parseSketch({ caption: 'leer', items: [] })).toBeNull()
    expect(parseSketch({ caption: 'falsch', items: { kind: 'line', from: [0, 0], to: [9, 9] } })).toBeNull()
    expect(parseSketch({ caption: 'ungültig', items: [{ kind: 'triangle' }, null, { kind: 'line', from: [0, 0], to: [0.5, 0] }] })).toBeNull()
  })

  it('garde les éléments valides dans l’ordre et nettoie la légende (une ligne, sans espace autour)', () => {
    const sketch = parseSketch({
      caption: '  Balken\n mit   Last ',
      items: [{ kind: 'triangle' }, complete('festlager'), 'x', complete('arrow'), { kind: 'line', from: [0, 0], to: [0, 0] }],
    })
    expect(sketch).toStrictEqual<Sketch>({ caption: 'Balken mit Last', items: [complete('festlager'), complete('arrow')] })
  })

  it('légende absente → chaîne vide ; légende trop longue → coupée à HANDNOTE_LIMITS.caption', () => {
    expect(parseSketch({ items: [complete('ground')] })?.caption).toBe('')
    const caption = parseSketch({ caption: 'Skizze '.repeat(60), items: [complete('ground')] })?.caption ?? ''
    expectCut(caption, L.caption)
    expect(caption.endsWith('…')).toBe(true)
  })

  it('au plus HANDNOTE_LIMITS.items éléments, les premiers ; les éléments rejetés ne comptent pas', () => {
    const lines = Array.from({ length: 50 }, (_, i) => ({ kind: 'line', from: [i, 0], to: [i, 10] }))
    const sketch = parseSketch({ caption: '', items: [...Array.from({ length: 15 }, () => ({ kind: 'triangle' })), ...lines] })
    expect(sketch?.items).toHaveLength(L.items)
    expect(sketch?.items[0]).toStrictEqual({ kind: 'line', from: [0, 0], to: [0, 10] })
    expect(sketch?.items[L.items - 1]).toStrictEqual({ kind: 'line', from: [L.items - 1, 0], to: [L.items - 1, 10] })
  })
})

describe('parseMindMap', () => {
  const branches = [
    { label: 'Metalle', children: ['Eisen'] },
    { label: 'Keramik', children: [] },
  ]

  it('null sans objet, sans thème, ou avec moins de 2 branches', () => {
    for (const raw of [null, 'Karte', 42, [], [{ center: 'x', branches }]]) expect(parseMindMap(raw)).toBeNull()
    expect(parseMindMap({ branches })).toBeNull()
    expect(parseMindMap({ center: '  $ $ ', branches })).toBeNull()
    expect(parseMindMap({ center: 42, branches })).toBeNull()
    expect(parseMindMap({ center: 'Werkstoffe', branches: [branches[0]] })).toBeNull()
    expect(parseMindMap({ center: 'Werkstoffe', branches: [branches[0], { label: '' }, { label: '   ' }, { children: ['x'] }] })).toBeNull()
    expect(parseMindMap({ center: 'Werkstoffe', branches: 'Metalle, Keramik' })).toBeNull()
  })

  it('garde 2 branches valides, même sans feuilles', () => {
    expect(parseMindMap({ center: 'Werkstoffe', branches: [{ label: 'Metalle' }, { label: 'Keramik', children: 'Glas' }] })).toStrictEqual<MindMap>({
      center: 'Werkstoffe',
      branches: [
        { label: 'Metalle', children: [] },
        { label: 'Keramik', children: [] },
      ],
    })
  })

  it('écarte les branches qui ne sont pas des objets et les feuilles vides ou qui ne sont pas du texte', () => {
    expect(parseMindMap({ center: 'Werkstoffe', branches: [null, 'x', 42, ['y'], { label: 'Metalle', children: ['Eisen', '', 7, null, '  ', 'Kupfer'] }, { label: 'Keramik' }] })).toStrictEqual<MindMap>({
      center: 'Werkstoffe',
      branches: [
        { label: 'Metalle', children: ['Eisen', 'Kupfer'] },
        { label: 'Keramik', children: [] },
      ],
    })
  })

  it('nettoie thème, branches et feuilles comme des légendes', () => {
    const map = parseMindMap({ center: '$\\alpha$-Eisen', branches: [{ label: '\\text{Gitter}  kubisch', children: [decoded(String.raw`\theta-Phase`)] }, { label: 'F_A' }] })
    expect(map).toStrictEqual<MindMap>({
      center: 'α-Eisen',
      branches: [
        { label: 'Gitter kubisch', children: ['θ-Phase'] },
        { label: 'F_A', children: [] },
      ],
    })
  })

  it('plafonds : branches, feuilles et longueurs ; les entrées écartées ne comptent pas', () => {
    const map = parseMindMap({
      center: 'Thema '.repeat(20),
      branches: [
        { label: '' },
        { label: '  ' },
        ...Array.from({ length: 10 }, (_, i) => ({ label: `Ast ${i} `.repeat(15), children: ['', ...Array.from({ length: 10 }, (_, j) => `Blatt ${j} `.repeat(10))] })),
      ],
    })
    expect(map).not.toBeNull()
    if (!map) return
    expectLabel(map.center, L.mapCenter)
    expect(map.branches).toHaveLength(L.branches)
    expect(map.branches[0]?.label.startsWith('Ast 0')).toBe(true)
    for (const b of map.branches) {
      expectLabel(b.label, L.branchLabel)
      expect(b.children).toHaveLength(L.children)
      expect(b.children[0]?.startsWith('Blatt 0')).toBe(true)
      for (const c of b.children) expectLabel(c, L.child)
    }
  })
})

describe('parseHandNote', () => {
  it('null pour ce qui n’est pas un objet', () => {
    for (const raw of [null, undefined, 'Notiz', 42, true, [], [BIEGUNG]]) expect(parseHandNote(raw)).toBeNull()
  })

  it('null sans titre', () => {
    for (const title of [undefined, '', '   \n ', 42, { text: 'x' }, ['Titel']]) {
      expect(parseHandNote({ ...BIEGUNG, title }), String(title)).toBeNull()
    }
  })

  it('null quand il n’y a rien à écrire sur la page (ni idée, ni étape, ni formule, ni croquis, ni carte)', () => {
    const empty = { title: 'Leer', idea: '  ', steps: ['', '  ', 3], formulas: [{ tex: '' }, '$ $', null], sketch: { caption: 'c', items: [{ kind: 'triangle' }] }, map: { center: 'x', branches: [{ label: 'nur eine' }] } }
    expect(parseHandNote(empty)).toBeNull()
    // L'astuce, la question, le piège et les surlignages ne suffisent pas.
    expect(parseHandNote({ ...empty, tip: 'Merkhilfe', check: 'Frage?', trap: { wrong: 'falsch', right: 'richtig' }, highlights: ['Leer'] })).toBeNull()
  })

  it('une seule rubrique de contenu suffit (idée, étape, formule, croquis ou carte)', () => {
    const only = (extra: Record<string, unknown>) => parseHandNote({ title: 'Nur eins', ...extra })
    expect(only({ idea: 'Kernidee' })?.idea).toBe('Kernidee')
    expect(only({ steps: ['Schritt'] })?.steps).toEqual(['Schritt'])
    expect(only({ formulas: ['F = m a'] })?.formulas).toEqual([{ tex: 'F = m a', legend: '' }])
    expect(only({ sketch: { items: [complete('ground')] } })?.sketch).toStrictEqual({ caption: '', items: [complete('ground')] })
    expect(only({ map: WERKSTOFFE.map })?.map?.branches).toHaveLength(4)
  })

  it('nettoie une note complète champ par champ', () => {
    const note = parseHandNote({
      title: '  Biegung   eines Balkens ',
      idea: decoded(String.raw`Ein Biegemoment $M_b$ erzeugt die Biegespannung $\theta$:\noben Druck, unten Zug.`),
      highlights: ['Biegemoment', 'Zug'],
      formulas: [{ tex: decoded(String.raw`$\frac{M_b}{W_b}$`), legend: ' M_b in Nmm\n W_b in mm³ ' }, 'W_b = \\dfrac{b h^2}{6}'],
      steps: ['  Lagerkräfte\tbestimmen ', decoded(String.raw`Winkel $\beta$ ablesen`)],
      trap: { wrong: ' In der Mitte am größten. ', right: 'Am Rand am größten.' },
      tip: ' Sprungbrett ',
      check: 'Wo ist σ null?\n',
      sketch: { caption: 'Balken', items: [complete('rect')] },
      map: null,
    })
    expect(note).toStrictEqual<HandNoteContent>({
      title: 'Biegung eines Balkens',
      idea: 'Ein Biegemoment $M_b$ erzeugt die Biegespannung $\\theta$: oben Druck, unten Zug.',
      highlights: ['Biegemoment', 'Zug'],
      formulas: [
        { tex: '\\frac{M_b}{W_b}', legend: 'M_b in Nmm W_b in mm³' },
        { tex: 'W_b = \\dfrac{b h^2}{6}', legend: '' },
      ],
      steps: ['Lagerkräfte bestimmen', 'Winkel $\\beta$ ablesen'],
      trap: { wrong: 'In der Mitte am größten.', right: 'Am Rand am größten.' },
      tip: 'Sprungbrett',
      check: 'Wo ist σ null?',
      sketch: { caption: 'Balken', items: [complete('rect')] },
      map: null,
    })
  })

  it('surlignages gardés seulement s’ils apparaissent hors formule dans l’idée ou une étape, en début de mot', () => {
    const note = parseHandNote({
      title: 'Spannung und Titelwort',
      idea: 'Die Spannung im Querschnitt $\\sigma = F/A$ steigt.',
      steps: ['Das Biegemoment bestimmen'],
      tip: 'Merkwort hier',
      check: 'Prüfwort?',
      trap: { wrong: 'Fallwort', right: 'richtig' },
      highlights: ['Spannung', 'sigma', 'Biegemoment', 'Merkwort', 'Prüfwort', 'Fallwort', 'pannung', 'Quer', 'x', 42, null, 'Titelwort'],
    })
    // « sigma » n'est que dans la formule ; « pannung » n'est pas en début de mot ; « Quer » l'est (Querschnitt).
    expect(note?.highlights).toEqual(['Spannung', 'Biegemoment', 'Quer'])
  })

  it('surlignages : nettoyés comme des légendes, sans doublon, dans l’ordre, HANDNOTE_LIMITS.highlights au plus', () => {
    const idea = 'Das α-Eisen hat Kraft, Moment, Lager, Balken, Feder, Masse und Dämpfer.'
    const note = parseHandNote({ title: 'T', idea, highlights: ['\\alpha-Eisen', 'Kraft', 'Kraft', 'Moment', 'Lager', 'Balken', 'Feder', 'Masse', 'Dämpfer'] })
    expect(note?.highlights).toEqual(['α-Eisen', 'Kraft', 'Moment', 'Lager', 'Balken', 'Feder'])
    expect(note?.highlights).toHaveLength(L.highlights)
  })

  it('un dollar isolé dans l’idée ne cache pas un terme écrit dans une étape', () => {
    // Avant correction : [] — l'idée et les étapes sont recollées, et le « $ » de l'idée s'apparie avec celui de l'étape.
    const note = parseHandNote({ title: 'T', idea: 'Kosten 5$ je Stück', steps: ['Die Spannung steigt mit $F$'], highlights: ['Spannung'] })
    expect(note?.highlights).toEqual(['Spannung'])
  })

  it('un surlignage à cheval sur une formule est écarté : il ne serait jamais surligné à l’écran', () => {
    const note = parseHandNote({ title: 'T', idea: 'Die Kraft $F$ wirkt am Hebel.', highlights: ['Kraft wirkt', 'Kraft', 'Hebel'] })
    expect(note?.highlights).toEqual(['Kraft', 'Hebel'])
  })

  it('un mot écrit seulement dans une formule $$…$$ n’est pas surligné', () => {
    const note = parseHandNote({ title: 'T', idea: 'Es gilt $$Moment = F \\cdot l$$ immer.', highlights: ['Moment', 'immer'] })
    expect(note?.highlights).toEqual(['immer'])
  })

  it('piège gardé seulement avec l’erreur et l’énoncé juste', () => {
    const base = { title: 'T', idea: 'i' }
    expect(parseHandNote({ ...base, trap: { wrong: 'falsch', right: 'richtig' } })?.trap).toEqual({ wrong: 'falsch', right: 'richtig' })
    for (const trap of [{ wrong: 'falsch' }, { right: 'richtig' }, { wrong: 'falsch', right: '   ' }, { wrong: 42, right: 'richtig' }, ['falsch', 'richtig'], 'falsch', null]) {
      expect(parseHandNote({ ...base, trap })?.trap, JSON.stringify(trap)).toBeNull()
    }
  })

  it('formules : texte ou objet, $ retirés, vides écartées, HANDNOTE_LIMITS.formulas au plus', () => {
    const note = parseHandNote({
      title: 'T',
      formulas: ['$E = mc^2$', null, 42, { tex: '' }, { tex: '  ' }, { legend: 'ohne tex' }, { tex: 'F = m a', legend: 'F in N' }, 'P = U I', 'R = U / I', 'Q = C U', 'W = F s'],
    })
    expect(note?.formulas).toEqual([
      { tex: 'E = mc^2', legend: '' },
      { tex: 'F = m a', legend: 'F in N' },
      { tex: 'P = U I', legend: '' },
      { tex: 'R = U / I', legend: '' },
    ])
  })

  it('étapes : textes non vides seulement, HANDNOTE_LIMITS.steps au plus, chacune coupée à HANDNOTE_LIMITS.step', () => {
    const note = parseHandNote({ title: 'T', steps: [3, '', '  ', ...Array.from({ length: 10 }, (_, i) => `Schritt ${i} `.repeat(i === 0 ? 60 : 1))] })
    expect(note?.steps).toHaveLength(L.steps)
    expect(note?.steps[1]).toBe('Schritt 1')
    expectCut(note?.steps[0] ?? '', L.step)
    expect(note?.steps[0]?.endsWith('…')).toBe(true)
  })

  it('astuce et question : une ligne, coupées à leur plafond ; absentes → chaîne vide', () => {
    const note = parseHandNote({ title: 'T', idea: 'i', tip: 'Merk dir '.repeat(80), check: '\n Warum? \n' })
    expectCut(note?.tip ?? '', L.tip)
    expect(note?.tip.endsWith('…')).toBe(true)
    expect(note?.check).toBe('Warum?')
    const bare = parseHandNote({ title: 'T', idea: 'i' })
    expect(bare).toStrictEqual<HandNoteContent>({ title: 'T', idea: 'i', highlights: [], formulas: [], steps: [], trap: null, tip: '', check: '', sketch: null, map: null })
  })

  it('les notes réalistes passent et respectent tous les plafonds', () => {
    for (const raw of [BIEGUNG, RC, WERKSTOFFE, ANSICHTEN, MESSY]) {
      const note = parseHandNote(raw)
      expect(note, raw.title).not.toBeNull()
      if (note) expectWithinLimits(note)
    }
    expect(parseHandNote(RC)?.sketch?.items).toHaveLength(RC.sketch.items.length)
    expect(parseHandNote(ANSICHTEN)?.sketch?.items).toHaveLength(ANSICHTEN.sketch.items.length)
  })

  it('réponse abîmée : LaTeX réparé, alias lus, nombres en texte lus, éléments invalides écartés', () => {
    const note = parseHandNote(MESSY)
    expect(note?.title).toBe('Winkel $\\theta$ am Hebel')
    expect(note?.idea.startsWith('Das Moment $M = F \\cdot l \\cdot \\sin\\theta$ wächst mit dem Hebelarm. Bei $\\theta = 90°$ ist es maximal. Kraft')).toBe(true)
    expect(note?.idea.endsWith('…')).toBe(true)
    expect(note?.highlights).toEqual(['Moment', 'Hebelarm'])
    expect(note?.formulas).toEqual([
      { tex: 'M = F \\cdot l \\cdot \\sin\\theta', legend: '' },
      { tex: '\\tau = \\dfrac{F}{A}', legend: 'τ Schubspannung in N/mm²' },
      { tex: 'a', legend: '' },
      { tex: 'b', legend: '' },
    ])
    expect(note?.steps.slice(0, 2)).toEqual(['Hebelarm bestimmen', 'Winkel $\\beta$ messen'])
    expect(note?.trap?.right).toBe('Es hängt von $\\sin\\theta$ ab.')
    expect(note?.sketch).toStrictEqual<Sketch>({
      caption: 'Hebel mit Kraft',
      items: [
        { kind: 'arrow', from: [50, 40], to: [50, 10], label: 'F_{res}', color: 'red' },
        { kind: 'line', from: [0, 40], to: [100, 40], dashdot: true },
        { kind: 'circle', at: [50, 40], r: 2.3 },
        { kind: 'dim', from: [10, 55], to: [90, 55], label: 'l' },
        { kind: 'axes', at: [70, 30], w: 30, h: 30, x: 'φ', y: 'ω' },
        { kind: 'moment', at: [50, 40], r: 4, ccw: true, label: 'τ' },
      ],
    })
  })

  describe('entrée hostile', () => {
    it('jamais d’exception, champ par champ, quelle que soit la valeur ; résultat null ou borné', () => {
      for (const field of CONTENT_KEYS) {
        for (const value of HOSTILE) {
          const note = parseHandNote({ ...BIEGUNG, [field]: value })
          // Seul un titre illisible fait tomber la note : le reste de BIEGUNG suffit à remplir la page.
          if (field !== 'title') expect(note, `${field} = ${String(value).slice(0, 20)}`).not.toBeNull()
          if (note) expectWithinLimits(note)
        }
      }
    }, HEAVY)

    it('tableaux énormes : résultat borné aux plafonds', () => {
      const note = parseHandNote({
        title: 'Groß',
        idea: 'Kraft und Moment',
        highlights: Array.from({ length: 200 }, (_, i) => (i % 2 ? 'Kraft' : `Wort${i}`)),
        formulas: Array.from({ length: 2000 }, () => 'F = m a'),
        steps: Array.from({ length: 2000 }, (_, i) => `Schritt ${i}`),
        sketch: { caption: 'c', items: Array.from({ length: 5000 }, () => ({ kind: 'line', from: [10, 10], to: [20, 10] })) },
        map: { center: 'Mitte', branches: Array.from({ length: 300 }, (_, i) => ({ label: `Ast ${i}`, children: Array.from({ length: 50 }, (_, j) => `Blatt ${j}`) })) },
      })
      expect(note).not.toBeNull()
      if (!note) return
      expectWithinLimits(note)
      expect(note.highlights).toEqual(['Kraft'])
      expect(note.formulas).toHaveLength(L.formulas)
      expect(note.steps).toHaveLength(L.steps)
      expect(note.steps[0]).toBe('Schritt 0')
      expect(note.sketch?.items).toHaveLength(L.items)
      expect(note.map?.branches).toHaveLength(L.branches)
      expect(note.map?.branches.every((b) => b.children.length === L.children)).toBe(true)
    })

    it('chaînes très longues : coupées à leur plafond', () => {
      const huge = 'Spannung '.repeat(200_000)
      // Le surlignage géant (coupé à 60 caractères) ne figure nulle part : il part ; « Spannung » reste.
      const note = parseHandNote({ title: huge, idea: huge, steps: [huge], formulas: [{ tex: huge, legend: huge }], trap: { wrong: huge, right: huge }, tip: huge, check: huge, highlights: ['Moment '.repeat(200_000), 'Spannung'] })
      expect(note).not.toBeNull()
      if (!note) return
      expectWithinLimits(note)
      // Coupés près du plafond (expectWithinLimits vérifie déjà le plafond lui-même).
      for (const text of [note.title, note.idea, note.tip, note.check, note.steps[0] ?? '']) {
        expect(text.endsWith('…')).toBe(true)
        expect(text.length).toBeGreaterThan(Math.min(L.title, L.idea, L.tip, L.check, L.step) - 10)
      }
      expect(note.highlights).toEqual(['Spannung'])
      const dollarsOnly = parseHandNote({ title: 'T', idea: '$'.repeat(100_001) })?.idea ?? ''
      expectCut(dollarsOnly, L.idea)
      expect(dollarsOnly.length).toBeGreaterThan(L.idea - 10)
    }, HEAVY)

    it('objets imbriqués là où un texte, un nombre ou une liste sont attendus', () => {
      const note = parseHandNote({
        title: 'T',
        idea: { text: 'Idee' },
        steps: { 0: 'Schritt' },
        formulas: [{ tex: { tex: 'x' } }, [['F = m a']]],
        trap: { wrong: { text: 'a' }, right: ['b'] },
        highlights: [{ term: 'T' }],
        sketch: { caption: { de: 'x' }, items: [{ kind: 'line', from: { x: { x: 1 }, y: 2 }, to: [[1, 2], [3, 4]] }, { kind: { name: 'line' }, from: [0, 0], to: [9, 9] }, complete('ground')] },
        map: { center: { text: 'x' }, branches: [{ label: 'a' }, { label: 'b' }] },
      })
      expect(note).toStrictEqual<HandNoteContent>({
        title: 'T',
        idea: '',
        highlights: [],
        formulas: [],
        steps: [],
        trap: null,
        tip: '',
        check: '',
        sketch: { caption: '', items: [complete('ground')] },
        map: null,
      })
    })

    it('objet qui se contient lui-même : pas de boucle infinie', () => {
      const raw: Record<string, unknown> = { title: 'Kreis', idea: 'Idee' }
      raw.sketch = raw
      raw.map = raw
      raw.trap = raw
      raw.formulas = [raw]
      raw.steps = [raw]
      expect(parseHandNote(raw)).toStrictEqual<HandNoteContent>({ title: 'Kreis', idea: 'Idee', highlights: [], formulas: [], steps: [], trap: null, tip: '', check: '', sketch: null, map: null })
    })

    it('une clé « __proto__ » venue du JSON n’est pas lue et ne pollue rien', () => {
      const raw = JSON.parse('{"title":"T","idea":"i","__proto__":{"sketch":{"items":[{"kind":"line","from":[0,0],"to":[50,50]}]},"polluted":true}}') as unknown
      const note = parseHandNote(raw)
      expect(note?.sketch).toBeNull()
      expect(({} as Record<string, unknown>).polluted).toBeUndefined()
      expect(({} as Record<string, unknown>).sketch).toBeUndefined()
    })
  })
})

describe('note enregistrée (HandNote)', () => {
  it('relie la source, son empreinte et un contenu validé qui survit au stockage, à la sauvegarde et à la relecture', () => {
    const source = fiche()
    const content = parseHandNote(BIEGUNG)
    expect(content).not.toBeNull()
    if (!content) return
    const stored: HandNote = {
      id: handNoteId('fiche', source.id),
      sourceKind: 'fiche',
      sourceId: source.id,
      subjectId: source.subjectId,
      sourceDigest: digest(ficheMaterial(source)),
      content,
      seed: 1234,
      createdAt: '2026-12-13T10:00:00.000Z',
    }
    expect(stored.id).toBe('fiche:f1')
    // IndexedDB (clonage structuré) et sauvegarde JSON rendent le même objet.
    expect(structuredClone(stored)).toStrictEqual(stored)
    const fromBackup = JSON.parse(JSON.stringify(stored)) as HandNote
    expect(fromBackup).toStrictEqual(stored)
    // Relecture avant affichage : rien ne change.
    expect(parseHandNote(fromBackup.content)).toStrictEqual(content)
    // La fiche modifiée depuis est signalée.
    expect(digest(ficheMaterial({ ...source, explanation: 'Neu erklärt.' }))).not.toBe(stored.sourceDigest)
  })
})

describe('wrapWords', () => {
  it('garde un texte court sur une ligne, coupe entre les mots', () => {
    expect(wrapWords('Metalle', 16)).toEqual(['Metalle'])
    expect(wrapWords('Leichtmetalle Aluminium Titan', 16)).toEqual(['Leichtmetalle', 'Aluminium Titan'])
    expect(wrapWords('  viel   Platz  ', 16)).toEqual(['viel Platz'])
  })

  it('un mot trop long reste entier', () => {
    expect(wrapWords('Donaudampfschifffahrt', 10)).toEqual(['Donaudampfschifffahrt'])
  })

  it('au-delà de maxLines lignes, la dernière gardée est raccourcie et finit par « … »', () => {
    expect(wrapWords('eins zwei drei vier fünf sechs', 9)).toEqual(['eins zwei', 'drei vie…'])
    expect(wrapWords('eins zwei drei vier fünf sechs', 9, 3)).toEqual(['eins zwei', 'drei vier', 'fünf…'])
    expect(wrapWords('eins zwei drei', 4, 1)).toEqual(['ein…'])
  })

  it('texte vide ou fait d’espaces → aucune ligne', () => {
    expect(wrapWords('', 10)).toEqual([])
    expect(wrapWords(' \n\t ', 10)).toEqual([])
  })

  it('invariants : maxLines lignes au plus, lignes de plusieurs mots ≤ max, aucun mot perdu sans « … »', () => {
    const texts = ['Leichtmetalle (Al, Ti)', 'Fertigungsverfahren nach DIN 8580', 'Donaudampfschifffahrtsgesellschaft und mehr', 'a b c d e f g h i j', 'Werkstoffe']
    for (const text of texts) {
      const words = text.split(/\s+/).filter(Boolean)
      for (let max = 1; max <= 30; max++) {
        for (const maxLines of [1, 2, 3]) {
          const lines = wrapWords(text, max, maxLines)
          const where = `${text} / ${max} / ${maxLines}`
          expect(lines.length, where).toBeGreaterThan(0)
          expect(lines.length, where).toBeLessThanOrEqual(maxLines)
          for (const line of lines.slice(0, -1)) if (line.includes(' ')) expect(line.length, where).toBeLessThanOrEqual(max)
          if (lines.join(' ') === words.join(' ')) continue
          // Texte raccourci : toutes les lignes sont prises, la dernière finit par « … » et le début du texte est intact.
          const last = lines[lines.length - 1] ?? ''
          expect(lines.length, where).toBe(maxLines)
          expect(last.endsWith('…'), where).toBe(true)
          expect(last.length, where).toBeLessThanOrEqual(Math.max(max, 2))
          expect(words.join(' ').startsWith([...lines.slice(0, -1), last.slice(0, -1)].join(' ')), where).toBe(true)
        }
      }
    }
  })
})

describe('handTextWidth', () => {
  it('largeur proportionnelle au nombre de caractères et à la taille, plus large en gras', () => {
    expect(handTextWidth('', 4)).toBe(0)
    expect(handTextWidth('abc', 4)).toBeCloseTo(6.72)
    expect(handTextWidth('abc', 4, true)).toBeCloseTo(7.32)
    expect(handTextWidth('abcd', 4)).toBeCloseTo(2 * handTextWidth('ab', 4))
    expect(handTextWidth('ab', 8)).toBeCloseTo(2 * handTextWidth('ab', 4))
    expect(handTextWidth('Werkstoffe', 3.7, true)).toBeGreaterThan(handTextWidth('Werkstoffe', 3.7))
  })
})

describe('layoutMindMap', () => {
  /** Interligne des textes de la carte (même valeur que le dessin, components/handnote/sketch.ts). */
  const LINE_HEIGHT = 1.25

  function box(node: MapNode, bold: boolean) {
    const w = Math.max(0, ...node.lines.map((line) => handTextWidth(line, node.size, bold)))
    const h = node.lines.length * LINE_HEIGHT * node.size
    const left = node.anchor === 'start' ? node.x : node.anchor === 'middle' ? node.x - w / 2 : node.x - w
    return { left, right: left + w, top: node.y - h / 2, bottom: node.y + h / 2 }
  }

  function expectLayout(map: MindMap, layout: MapLayout) {
    const { width, height, center } = layout
    expect(width).toBeGreaterThanOrEqual(100)
    expect(Number.isInteger(width) && Number.isInteger(height)).toBe(true)
    expect(height).toBeGreaterThan(0)

    const inFrame = (node: MapNode, bold: boolean, what: string) => {
      expect(node.x >= 0 && node.x <= width && node.y >= 0 && node.y <= height, `${what} : ancre hors cadre`).toBe(true)
      const b = box(node, bold)
      expect(b.left >= 0 && b.right <= width && b.top >= 0 && b.bottom <= height, `${what} : texte hors cadre ${JSON.stringify(b)}`).toBe(true)
    }

    // Thème : l'ellipse entière dans le cadre.
    // Libellé jamais tronqué : remises bout à bout, les lignes redonnent le libellé entier.
    expect(center.lines).toEqual(wrapWords(map.center, 12, Infinity))
    expect(center.lines.join(' ')).toBe(map.center)
    expect(center.anchor).toBe('middle')
    expect(center.size).toBe(MAP_FONT.center)
    inFrame(center, true, 'thème')
    expect(center.x - center.w / 2).toBeGreaterThanOrEqual(0)
    expect(center.x + center.w / 2).toBeLessThanOrEqual(width)
    expect(center.y - center.h / 2).toBeGreaterThanOrEqual(0)
    expect(center.y + center.h / 2).toBeLessThanOrEqual(height)

    expect(layout.branches).toHaveLength(map.branches.length)
    let previousBottom = Number.NEGATIVE_INFINITY
    map.branches.forEach((source, i) => {
      const branch = layout.branches[i]
      if (!branch) throw new Error(`branche ${i} absente`)
      expect(branch.node.lines).toEqual(wrapWords(source.label, 16, Infinity))
      expect(branch.node.lines.join(' ')).toBe(source.label)
      expect(branch.node.anchor).toBe('start')
      expect(branch.node.size).toBe(MAP_FONT.branch)
      inFrame(branch.node, true, `branche ${i}`)
      expect(branch.node.x).toBeGreaterThan(center.x + center.w / 2)
      expect(Math.abs(branch.width - (box(branch.node, true).right - branch.node.x))).toBeLessThanOrEqual(0.05 + 1e-9)
      expect(branch.children).toHaveLength(source.children.length)

      const label = box(branch.node, true)
      let previousChild = Number.NEGATIVE_INFINITY
      const kids = branch.children.map((child, j) => {
        expect(child.lines).toEqual(wrapWords(source.children[j] ?? '', 24, Infinity))
        expect(child.lines.join(' ')).toBe(source.children[j])
        expect(child.anchor).toBe('start')
        expect(child.size).toBe(MAP_FONT.child)
        inFrame(child, false, `feuille ${i}.${j}`)
        // Les feuilles sont à droite de leur branche.
        expect(child.x).toBeGreaterThan(branch.node.x + branch.width)
        const b = box(child, false)
        expect(b.left).toBeGreaterThan(label.right)
        // Feuilles d'une même branche : l'une sous l'autre, sans se toucher.
        expect(b.top, `feuille ${i}.${j}`).toBeGreaterThan(previousChild)
        previousChild = b.bottom
        return b
      })
      // Deux branches (texte et feuilles) ne se chevauchent pas verticalement.
      const top = Math.min(label.top, ...kids.map((k) => k.top))
      const bottom = Math.max(label.bottom, ...kids.map((k) => k.bottom))
      expect(top, `branche ${i}`).toBeGreaterThan(previousBottom)
      previousBottom = bottom
    })
  }

  const mustMap = (raw: unknown): MindMap => {
    const map = parseMindMap(raw)
    if (!map) throw new Error('carte mentale invalide')
    return map
  }

  const SMALL = mustMap({ center: 'Werkstoffe', branches: [{ label: 'Metalle', children: ['Eisen'] }, { label: 'Keramik' }] })
  const GWF = mustMap(WERKSTOFFE.map)
  const BIG = mustMap({
    center: 'Fertigungsverfahren nach DIN 8580 mit allen Hauptgruppen',
    branches: Array.from({ length: 6 }, (_, i) => ({
      label: `Hauptgruppe ${i + 1} mit langem Namen`,
      children: Array.from({ length: 4 }, (_, j) => (j === 3 ? 'Donaudampfschifffahrtsgesellschaftskapitänsmütze' : `Verfahren ${j + 1} der Gruppe ${i + 1} mit Erklärung`)),
    })),
  })

  it.each([
    ['petite carte', SMALL],
    ['carte des Werkstoffe', GWF],
    ['carte pleine (6 branches × 4 feuilles, textes longs)', BIG],
  ] as const)('%s : cadre d’au moins 100 de large, tout dedans, branches séparées, feuilles à droite', (_name, map) => {
    expectLayout(map, layoutMindMap(map))
  })

  it('libellés permis par la consigne affichés en entier (avant : « Werkstoffe » perdu, « metallische… »)', () => {
    const map = parseMindMap({
      center: 'Eigenschaften der metallischen Werkstoffe',
      branches: [
        { label: 'Prüfung metallischer Werkstoffe', children: ['Zugversuch nach DIN EN ISO 6892', 'Härteprüfung'] },
        { label: 'Kennwerte', children: ['Elastizitätsgrenze Streckgrenze Zugfestigkeit'] },
      ],
    })
    if (!map) throw new Error('carte rejetée')
    const layout = layoutMindMap(map)
    expect(layout.center.lines.join(' ')).toBe('Eigenschaften der metallischen Werkstoffe')
    expect(layout.branches[0]?.node.lines.join(' ')).toBe('Prüfung metallischer Werkstoffe')
    expect(layout.branches[1]?.children[0]?.lines).toEqual(['Elastizitätsgrenze', 'Streckgrenze', 'Zugfestigkeit'])
    expect(JSON.stringify(layout)).not.toContain('…')
  })

  it('le cadre s’élargit et s’allonge pour une carte chargée', () => {
    const small = layoutMindMap(SMALL)
    const big = layoutMindMap(BIG)
    expect(small.width).toBe(100)
    expect(big.width).toBeGreaterThan(100)
    expect(big.height).toBeGreaterThan(small.height)
  })

  it('même carte, même mise en page', () => {
    expect(layoutMindMap(GWF)).toStrictEqual(layoutMindMap(mustMap(WERKSTOFFE.map)))
  })

  it('invariants sur 300 cartes tirées au hasard (graine fixe)', () => {
    const r = prng(8580)
    let checked = 0
    for (let n = 0; n < 300; n++) {
      const word = () => pick(r, ['Metalle', 'Keramik', 'Polymere', 'Verbund', 'Eisen', 'Stahl', 'Gusseisen', 'Aluminium', 'α-Eisen', 'Härte', 'Donaudampfschifffahrtsgesellschaft', 'F_A', 'x^2'])
      const words = (k: number) => Array.from({ length: k }, word).join(' ')
      const map = parseMindMap({
        center: words(int(r, 1, 8)),
        branches: Array.from({ length: int(r, 2, 8) }, () => ({ label: words(int(r, 1, 6)), children: Array.from({ length: int(r, 0, 6) }, () => words(int(r, 1, 9))) })),
      })
      if (!map) continue
      checked++
      expectLayout(map, layoutMindMap(map))
    }
    expect(checked).toBe(300)
  }, HEAVY)
})

describe('idempotence : parseHandNote(parseHandNote(x)) = parseHandNote(x)', () => {
  it.each([
    ['Biegung (TM2)', BIEGUNG],
    ['RC-Glied (ELT)', RC],
    ['Werkstoffe (GWF)', WERKSTOFFE],
    ['Dreitafelprojektion (TZ)', ANSICHTEN],
    ['réponse abîmée', MESSY],
  ] as const)('%s', (_name, raw) => {
    const once = parseHandNote(raw)
    expect(once).not.toBeNull()
    expect(parseHandNote(once)).toStrictEqual(once)
    // Une note validée passe telle quelle dans IndexedDB et dans une sauvegarde JSON.
    expect(structuredClone(once)).toStrictEqual(once)
    expect(JSON.parse(JSON.stringify(once))).toStrictEqual(once)
  })

  const WORDS = ['Kraft', 'Moment', 'Spannung', 'Biegung', 'Lager', 'Balken', 'Querschnitt', 'Fläche', 'Länge', 'Widerstand', 'Strom', 'Wärme', 'Energie', 'Druck', 'Zug', 'neutrale', 'Faser', 'Einheit', 'Größe', 'Ansicht', 'Kante', 'Schnitt', 'Werkstoff', 'Gefüge', 'Härte']
  const TEX = [
    String.raw`\sigma = \dfrac{F}{A}`,
    String.raw`M_b = F \cdot l`,
    String.raw`u_C(t) = U_0 \left(1 - e^{-t/\tau}\right)`,
    String.raw`W_b = \dfrac{b h^2}{6}`,
    String.raw`\theta = \omega t`,
    String.raw`\beta \neq \nu`,
    String.raw`\frac{\rho}{2} v^2`,
  ]
  /** Comme le JSON du modèle : « \t », « \f », « \b », « \n », « \r » devant une lettre deviennent des caractères de contrôle. */
  const brokenByJson = (tex: string) => tex.replace(/\\([tfbnr])(?=[a-zA-Z])/g, (_all, c: string) => ({ t: '\t', f: '\f', b: '\b', n: '\n', r: '\r' })[c] ?? c)

  function randomNote(r: Rand): Record<string, unknown> {
    const tex = () => (r() < 0.5 ? brokenByJson(pick(r, TEX)) : pick(r, TEX))
    const sentence = (words: number, withTex: boolean) => {
      const parts = Array.from({ length: words }, () => pick(r, WORDS))
      if (withTex) parts.splice(int(r, 0, parts.length), 0, `$${tex()}$`)
      return parts.join(r() < 0.2 ? '  \n ' : ' ')
    }
    const label = () => pick(r, ['F_A', 'M_b', '\\sigma_{max}', brokenByJson('\\tau'), 'R_1', 'l/2', '$U_0$', 'Lager A', ''])
    const p = () => {
      const x = num(r, 5, 95)
      const y = num(r, 5, 55)
      return r() < 0.15 ? { x, y } : r() < 0.15 ? [String(x), String(y)] : [x, y]
    }
    const item = () => ({
      [r() < 0.85 ? 'kind' : 'type']: pick(r, [...ALL_KINDS, 'pfeil', 'feder', 'Kreis', 'bemaßung', 'achsen', 'triangle']),
      from: p(),
      to: p(),
      at: p(),
      points: Array.from({ length: int(r, 0, 30) }, p),
      w: num(r, 0, 120),
      h: num(r, 0, 70),
      r: num(r, 0, 40),
      text: r() < 0.9 ? sentence(int(r, 1, 12), false) : '',
      label: label(),
      color: pick(r, ['red', 'rot', 'blau', 'Grün', 'black', 'purple', undefined]),
      dashed: r() < 0.3,
      dashdot: r() < 0.2,
      hatch: r() < 0.3,
      closed: r() < 0.5,
      side: pick(r, ['left', 'right', 'rechts', undefined]),
      ccw: pick(r, [true, false, undefined]),
      x: label(),
      y: label(),
    })
    return {
      title: r() < 0.97 ? sentence(int(r, 1, r() < 0.1 ? 40 : 6), r() < 0.2) : '',
      idea: r() < 0.9 ? sentence(int(r, 3, r() < 0.15 ? 200 : 25), r() < 0.6) : '',
      highlights: Array.from({ length: int(r, 0, 9) }, () => pick(r, WORDS).slice(0, int(r, 1, 12))),
      formulas: Array.from({ length: int(r, 0, 6) }, () => (r() < 0.3 ? tex() : { tex: tex(), legend: sentence(int(r, 2, r() < 0.1 ? 80 : 10), false) })),
      steps: Array.from({ length: int(r, 0, 9) }, () => (r() < 0.1 ? 42 : sentence(int(r, 2, r() < 0.1 ? 90 : 15), r() < 0.5))),
      trap: r() < 0.5 ? { wrong: sentence(int(r, 2, 10), r() < 0.3), right: r() < 0.8 ? sentence(int(r, 2, 10), false) : '' } : null,
      tip: r() < 0.8 ? sentence(int(r, 2, r() < 0.1 ? 90 : 12), false) : '',
      check: r() < 0.8 ? `${sentence(int(r, 2, 12), r() < 0.2)}?` : '',
      sketch: r() < 0.6 ? { caption: sentence(int(r, 2, r() < 0.1 ? 60 : 8), false), items: Array.from({ length: int(r, 0, r() < 0.1 ? 60 : 12) }, item) } : null,
      map:
        r() < 0.4
          ? {
              center: sentence(int(r, 1, r() < 0.1 ? 20 : 4), false),
              branches: Array.from({ length: int(r, 0, 9) }, () =>
                r() < 0.1 ? 'x' : { label: r() < 0.9 ? sentence(int(r, 1, r() < 0.1 ? 20 : 3), false) : '', children: Array.from({ length: int(r, 0, 7) }, () => (r() < 0.1 ? 7 : sentence(int(r, 1, 4), false))) },
              ),
            }
          : null,
    }
  }

  it('sur 400 notes valides tirées au hasard (graine fixe), avec plafonds et surlignages visibles', () => {
    const r = prng(20261213)
    let kept = 0
    for (let n = 0; n < 400; n++) {
      const once = parseHandNote(randomNote(r))
      expect(parseHandNote(once), `note n° ${n}`).toStrictEqual(once)
      if (!once) continue
      kept++
      expectWithinLimits(once)
      expect(JSON.parse(JSON.stringify(once)), `note n° ${n}`).toStrictEqual(once)
      // Chaque surlignage gardé sera bien surligné à l'affichage (texte hors formules de l'idée ou d'une étape).
      // Même découpage qu'à l'écran : splitMath, puis chaque morceau de texte à part.
      const plain = [once.idea, ...once.steps].flatMap((text) => splitMath(text).flatMap((part) => (part.type === 'text' ? [part.value] : [])))
      for (const h of once.highlights) expect(plain.some((text) => markTerms(text, [h]).some((part) => part.mark)), `note n° ${n} : ${h}`).toBe(true)
    }
    expect(kept).toBeGreaterThan(300)
  }, HEAVY)

  it('une note dont le seul croquis est un rectangle collé au bord droit se relit à l’identique', () => {
    // Avant correction : la 1re lecture garde le rectangle rogné à w = 0 ; la 2e (affichage, import de sauvegarde) le rejette,
    // la note n'a plus de contenu et devient null (validateBackup lèverait « note manuscrite illisible »).
    const once = parseHandNote({ title: 'Wand', sketch: { caption: '', items: [{ kind: 'rect', at: [100, 10], w: 5, h: 20, hatch: true }] } })
    expect(parseHandNote(once)).toStrictEqual(once)
  })

  it('une formule de plus de HANDNOTE_LIMITS.tex caractères coupée sur une espace se relit à l’identique', () => {
    // Avant correction : 1re lecture « a…a » + espace finale (400 caractères), 2e lecture sans l'espace (399).
    const once = parseHandNote({ title: 'T', formulas: [`${'a'.repeat(L.tex - 1)} + b`] })
    expect(parseHandNote(once)).toStrictEqual(once)
  })
})
