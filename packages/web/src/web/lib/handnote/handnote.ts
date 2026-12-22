// Notes manuscrites (demande du propriétaire, 13 déc. 2026) : logique pure, sans React ni base.
// - `parseHandNote` valide et nettoie la réponse de l'IA (et toute note relue d'une sauvegarde) : champs bornés,
//   éléments de croquis inconnus écartés, de même que ceux qui sortent du cadre au-delà de OUTSIDE_TOLERANCE (un
//   trait ou une force est découpé par le cadre, direction gardée), formules réparées (barres obliques perdues).
// - Le croquis n'est jamais du SVG venu de l'IA : une liste d'éléments simples (flèche, appui, résistance…) que le
//   code dessine (components/handnote/sketch.ts).
// - Surlignage, indices des légendes, mise en page de la carte mentale, texte envoyé à l'IA, empreinte.

import type {
  FeynmanNote,
  Flashcard,
  HandNoteContent,
  HandNoteFormula,
  HandNoteSourceKind,
  MindMap,
  Sketch,
  SketchInk,
  SketchItem,
  SketchPoint,
  SketchTwoPole,
  LearningProfile,
} from './types'
import { repairLatex } from './katex-json'

/** Grille du croquis décrite à l'IA : x de 0 à 100, y de 0 à 60 (vers le bas). */
export const GRID_W = 100
export const GRID_H = 60

/** Plafonds des champs (caractères ou nombre d'éléments). Au-delà, le texte est coupé, les éléments ignorés. */
export const HANDNOTE_LIMITS = {
  title: 120,
  idea: 700,
  highlight: 60,
  highlights: 6,
  formulas: 4,
  tex: 400,
  legend: 300,
  steps: 7,
  step: 320,
  trap: 320,
  tip: 320,
  check: 320,
  caption: 160,
  items: 40,
  points: 24,
  label: 24,
  text: 60,
  mapCenter: 48,
  branches: 6,
  branchLabel: 48,
  children: 4,
  child: 48,
} as const

const L = HANDNOTE_LIMITS

export function handNoteId(kind: HandNoteSourceKind, sourceId: string): string {
  return `${kind}:${sourceId}`
}

/** Empreinte courte (FNV-1a 32 bits) du texte envoyé à l'IA : sert à voir si la fiche ou la carte a changé. */
export function digest(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** Papier du carnet selon la matière : quadrillé pour le calcul, ligné pour le par-cœur, pointillé pour le dessin. */
export type Paper = 'squared' | 'lined' | 'dots'

export function paperFor(profile: LearningProfile | null): Paper {
  if (profile === 'memoire') return 'lined'
  if (profile === 'spatial') return 'dots'
  return 'squared'
}

// ---------------------------------------------------------------------------
// Texte envoyé à l'IA

/** Une fiche Feynman mise en forme pour l'IA (rubriques vides omises, formule entre $…$). */
export function ficheMaterial(note: FeynmanNote): string {
  const rows: Array<[string, string]> = [
    ['Titel', note.title],
    ['Wofür', note.purpose],
    ['Formel', note.formula.trim() ? `$${note.formula.trim()}$` : ''],
    ['Symbole', note.symbols],
    ['Herleitung', note.derivation],
    ['Erklärung', note.explanation],
    ['Analogie', note.analogy],
    ['Rechenweg', note.steps],
  ]
  return rows
    .filter(([, value]) => value.trim() !== '')
    .map(([label, value]) => `${label}:\n${value.trim()}`)
    .join('\n\n')
}

/** Une carte mise en forme pour l'IA. */
export function cardMaterial(card: Pick<Flashcard, 'front' | 'back'>): string {
  return `Frage:\n${card.front.trim()}\n\nAntwort:\n${card.back.trim()}`
}

// ---------------------------------------------------------------------------
// Nettoyage des champs

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const round1 = (value: number) => Math.round(value * 10) / 10

/** Valeur d'une table de correspondance, sans les propriétés héritées d'Object (« constructor », « toString »…). */
function lookup<T>(table: Record<string, T>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined
}

/** Formules d'un texte, découpées exactement comme `splitMath` (MathText) : bloc `$$…$$` ou formule `$…$`. */
const MATH = /\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$\n]+?)(?<!\\)\$/g
/**
 * Même découpage sur le texte brut, avant la réduction des espaces : un « \nu » lu comme saut de ligne + « u » ne
 * doit pas couper sa formule. Une fois les espaces réduits, les deux expressions découpent le texte de la même façon.
 */
const MATH_RAW = /\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$]+?)(?<!\\)\$/g
const DOLLAR = /(?<!\\)\$/

/** Une formule sans délimiteurs, barres obliques perdues remises (bloc partagé `repairLatex`, sur cette seule formule). */
const repairTex = (tex: string) => repairLatex(`$${tex}$`).slice(1, -1)

/** Coupe à `n` unités UTF-16 sans séparer une paire de substitution (emoji, lettres mathématiques comme 𝐹). */
function cut(text: string, n: number): string {
  const out = text.slice(0, Math.max(0, n))
  return /[\uD800-\uDBFF]$/.test(out) ? out.slice(0, -1) : out
}

/** Position du premier dollar non échappé qui n'appartient à aucune formule complète (formule restée ouverte), ou -1. */
function openFormula(value: string): number {
  let last = 0
  for (const m of value.matchAll(MATH)) {
    const at = m.index ?? 0
    const stray = value.slice(last, at).search(DOLLAR)
    if (stray >= 0) return last + stray
    last = at + m[0].length
  }
  const stray = value.slice(last).search(DOLLAR)
  return stray < 0 ? -1 : last + stray
}

/**
 * Virgule décimale allemande dans une formule : « 0,63 » devient « 0{,}63 », sinon KaTeX la traite comme une
 * ponctuation et ajoute une espace (« 0, 63 »).
 */
export function decimalComma(tex: string): string {
  return tex.replace(/(\d),(?=\d)/g, '$1{,}')
}

/**
 * Texte de la note : formules réparées, espaces réduits (une seule ligne), coupé à `max` caractères sans laisser de
 * formule ouverte.
 */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  // Réparation formule par formule (bloc $$…$$ compris), avant la réduction des espaces : « \theta » lu comme
  // tabulation + « heta » doit revenir. Hors formule, seules les commandes coupées et les lettres grecques sont reprises
  // (voir `textSymbols`).
  let out = ''
  let last = 0
  for (const m of value.matchAll(MATH_RAW)) {
    const [whole, block, inline] = m
    out += textSymbols(value.slice(last, m.index))
    out += block !== undefined ? `$$${decimalComma(repairTex(block))}$$` : `$${decimalComma(repairTex(inline ?? ''))}$`
    last = m.index + whole.length
  }
  out = `${out}${textSymbols(value.slice(last))}`.replace(/\s+/g, ' ').trim()
  if (out.length > max) {
    out = cut(out, max)
    const open = openFormula(out)
    if (open >= 0) out = out.slice(0, open)
    out = `${out.trimEnd()}…`
  }
  return out
}

/** Formule LaTeX sans délimiteurs. */
export function cleanTex(value: unknown): string {
  if (typeof value !== 'string') return ''
  const repaired = repairTex(value.replace(/\$/g, ''))
  // Rogner aussi après la coupe : une formule coupée sur une espace se relit à l'identique.
  return cut(decimalComma(repaired.replace(/\s+/g, ' ').trim()), L.tex).trim()
}

const SYMBOLS: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'ϑ',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  cdot: '·',
  times: '×',
  infty: '∞',
  approx: '≈',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  neq: '≠',
  pm: '±',
  to: '→',
  rightarrow: '→',
  partial: '∂',
  nabla: '∇',
  circ: '°',
  degree: '°',
}

/** Commandes sans symbole propre, reconnues elles aussi quand un caractère de contrôle du JSON les a coupées. */
const COMMANDS = new Set(['text', 'mathrm', 'mathit', 'mathbf', 'operatorname', 'frac', 'dfrac', 'tfrac', 'bar', 'vec', 'hat', 'dot', 'ddot', 'tilde', 'overline', 'sqrt', 'left', 'right', 'quad'])
/** Lettre que le JSON a lue comme caractère de contrôle : « \t » de « \theta », « \n » de « \nabla »… */
const CONTROL_LETTER: Record<string, string> = { '\t': 't', '\f': 'f', '\x08': 'b', '\r': 'r', '\n': 'n' }

/**
 * Texte hors formule d'un champ de la note. Une commande que le JSON a coupée retrouve sa barre (« \tau » lu comme
 * tabulation + « au »), seulement si le tout forme une commande connue ; puis une lettre grecque ou un symbole écrit en
 * commande devient son caractère (« \tau » → « τ »). Le reste, vrais retours à la ligne compris, n'est pas touché.
 */
function textSymbols(part: string): string {
  return part
    // oxlint-disable-next-line no-control-regex -- caractères de contrôle retirés exprès (repris de 9/9)
    .replace(/([\t\f\x08\r\n])([a-zA-Z]+)/g, (whole, ctrl: string, letters: string) => {
      const name = (CONTROL_LETTER[ctrl] ?? '') + letters
      return lookup(SYMBOLS, name) !== undefined || COMMANDS.has(name) ? `\\${name}` : whole
    })
    .replace(/(?<!\\)\\([a-zA-Z]+)/g, (whole, name: string) => lookup(SYMBOLS, name) ?? whole)
}

/**
 * Légende courte d'un croquis ou d'une carte mentale : texte simple, sans formule. Les commandes grecques
 * (« \sigma ») deviennent des lettres ; « _ » et « ^ » restent pour les indices (voir `labelParts`).
 */
export function plainLabel(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  // Caractère de contrôle suivi de lettres : commande coupée par le JSON seulement si le tout forme une commande connue
  // (« \theta », « \nabla »). Sinon c'est un vrai retour à la ligne ou une tabulation : une espace, et rien après un
  // trait d'union (« kubisch-\nraumzentriert » → « kubisch-raumzentriert », « neutrale\nFaser » → « neutrale Faser »).
  // oxlint-disable-next-line no-control-regex -- caractères de contrôle retirés exprès (repris de 9/9)
  let out = value.replace(/([\t\f\x08\r\n])([a-zA-Z]*)/g, (_whole, ctrl: string, letters: string, at: number, all: string) => {
    const name = (CONTROL_LETTER[ctrl] ?? '') + letters
    if (lookup(SYMBOLS, name) !== undefined || COMMANDS.has(name)) return `\\${name}`
    return (ctrl === '\n' || ctrl === '\r') && all[at - 1] === '-' ? letters : ` ${letters}`
  })
  out = out.replace(/\\(?:text|mathrm|mathit|mathbf|operatorname)\s*\{([^{}]*)\}/g, '$1')
  out = out.replace(/\\([a-zA-Z]+)/g, (_whole, name: string) => lookup(SYMBOLS, name) ?? name)
  out = out
    // Espacements LaTeX : « 1\,000 N » se lit « 1 000 N », jamais « 1,000 N » (qui vaut 1 en allemand).
    .replace(/\\[,;:> ]/g, ' ')
    .replace(/\\!/g, '')
    .replace(/\\(.)/g, '$1')
    .replace(/\$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return out.length > max ? `${cut(out, max - 1).trimEnd()}…` : out
}

/** Morceau d'une légende : texte normal, en indice ou en exposant. */
export interface LabelPart {
  text: string
  pos: 'base' | 'sub' | 'sup'
}

/** « F_A », « σ_{max} », « x^2 » → morceaux à placer en indice ou en exposant. Les accolades restantes tombent. */
export function labelParts(label: string): LabelPart[] {
  const out: LabelPart[] = []
  let base = ''
  const flush = () => {
    const text = base.replace(/[{}]/g, '')
    if (text) out.push({ text, pos: 'base' })
    base = ''
  }
  let i = 0
  while (i < label.length) {
    const ch = label[i] ?? ''
    if ((ch === '_' || ch === '^') && i + 1 < label.length) {
      let j = i + 1
      let part = ''
      if (label[j] === '{') {
        const end = label.indexOf('}', j)
        part = end > j ? label.slice(j + 1, end) : label.slice(j + 1)
        j = end > j ? end + 1 : label.length
      } else {
        // « σ_b,max » : la virgule collée suivie de minuscules fait partie de l'indice. « F_A, F_B », « F_1,F_2 » ou
        // « σ_x,σ_y » non : espace après la virgule, majuscule, ou nouvelle grandeur avec son propre indice.
        const run = /^[\p{L}\p{N}]+(?:,[\p{Ll}\p{N}]+(?![\p{L}\p{N}_^]))*/u.exec(label.slice(j))
        if (run) {
          part = run[0]
          j += part.length
        }
      }
      part = part.replace(/[{}]/g, '')
      if (part) {
        flush()
        out.push({ text: part, pos: ch === '_' ? 'sub' : 'sup' })
        i = j
        continue
      }
    }
    base += ch
    i += 1
  }
  flush()
  return out
}

// ---------------------------------------------------------------------------
// Surlignage

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Expression qui trouve les termes (casse ignorée), en début de mot, jusqu'à la fin du mot (« Spannung » → « Spannungen »). */
function termRegex(terms: string[]): RegExp | null {
  const unique = [...new Set(terms.map((t) => t.trim()).filter((t) => t.length >= 2))].sort((a, b) => b.length - a.length)
  if (unique.length === 0) return null
  const body = unique.map((t) => escapeRegex(t).replace(/\s+/g, '\\s+')).join('|')
  // Jamais dans un indice : ni juste après « _ », « ^ » ou « { » (« Zug » dans « σ_Zug »), ni après une virgule collée
  // (« max » dans « σ_b,max ») ; surligner ce morceau casserait l'indice à l'affichage. Un terme qui finit dans un indice
  // (« σ_b ») prend l'indice entier, virgule comprise, comme `labelParts`.
  const tail = '[\\p{L}\\p{N}]*(?:(?<=_[\\p{L}\\p{N}]+(?:,[\\p{L}\\p{N}]+)*),[\\p{Ll}\\p{N}]+(?![\\p{L}\\p{N}_^]))*'
  return new RegExp(`(?<![\\p{L}\\p{N}_^{,])(?:${body})${tail}`, 'giu')
}

/** Découpe un texte simple (sans formule) en morceaux surlignés ou non. */
export function markTerms(text: string, terms: string[]): Array<{ text: string; mark: boolean }> {
  if (!text) return []
  const re = termRegex(terms)
  if (!re) return [{ text, mark: false }]
  const out: Array<{ text: string; mark: boolean }> = []
  let last = 0
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0
    if (at > last) out.push({ text: text.slice(last, at), mark: false })
    out.push({ text: m[0], mark: true })
    last = at + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last), mark: false })
  return out
}

/** Morceaux de texte hors formules, découpés comme à l'affichage (`splitMath`). */
function textParts(text: string): string[] {
  const parts: string[] = []
  let last = 0
  for (const m of text.matchAll(MATH)) {
    const at = m.index ?? 0
    parts.push(text.slice(last, at))
    last = at + m[0].length
  }
  parts.push(text.slice(last))
  return parts
}

/** Le terme sera-t-il surligné à l'affichage ? Cherché morceau par morceau : un terme ne chevauche pas une formule. */
function appearsIn(text: string, term: string): boolean {
  return textParts(text).some((part) => markTerms(part, [term]).some((m) => m.mark))
}

// ---------------------------------------------------------------------------
// Croquis

const toNumber = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    return Number.isFinite(n) ? n : null
  }
  return null
}

/** [x, y] (ou {x, y}) au dixième, tel que l'IA l'a écrit (pas encore ramené dans la grille). */
function rawPoint(value: unknown): SketchPoint | null {
  let x: unknown
  let y: unknown
  if (Array.isArray(value) && value.length >= 2) [x, y] = value
  else if (isRecord(value)) ({ x, y } = value)
  else return null
  const nx = toNumber(x)
  const ny = toNumber(y)
  if (nx === null || ny === null) return null
  return [round1(nx), round1(ny)]
}

/**
 * Débord toléré hors du cadre (unités de la grille). Au-delà, l'élément est écarté : le ramener au bord changerait
 * sa direction ou sa forme, et le croquis aurait l'air juste avec une physique fausse.
 */
export const OUTSIDE_TOLERANCE = 5

const outside = (p: SketchPoint) =>
  p[0] < -OUTSIDE_TOLERANCE || p[0] > GRID_W + OUTSIDE_TOLERANCE || p[1] < -OUTSIDE_TOLERANCE || p[1] > GRID_H + OUTSIDE_TOLERANCE
const inGrid = (p: SketchPoint): SketchPoint => [clamp(p[0], 0, GRID_W), clamp(p[1], 0, GRID_H)]

/** Point ramené dans la grille s'il en dépasse de OUTSIDE_TOLERANCE au plus ; null au-delà. */
function point(value: unknown): SketchPoint | null {
  const p = rawPoint(value)
  return p && !outside(p) ? inGrid(p) : null
}

/** Segment découpé par le cadre, direction gardée (Liang–Barsky) ; null s'il est entièrement dehors. */
function clipSegment(a: SketchPoint, b: SketchPoint): [SketchPoint, SketchPoint] | null {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  let t0 = 0
  let t1 = 1
  const edges: Array<[number, number]> = [
    [-dx, a[0]],
    [dx, GRID_W - a[0]],
    [-dy, a[1]],
    [dy, GRID_H - a[1]],
  ]
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null
      continue
    }
    const t = q / p
    if (p < 0) {
      if (t > t1) return null
      t0 = Math.max(t0, t)
    } else {
      if (t < t0) return null
      t1 = Math.min(t1, t)
    }
  }
  const at = (t: number): SketchPoint => inGrid([round1(a[0] + t * dx), round1(a[1] + t * dy)])
  // inGrid ramène aussi -0 à 0 (perdu en JSON, et différent de 0 pour une comparaison stricte).
  return [t0 === 0 ? inGrid(a) : at(t0), t1 === 1 ? inGrid(b) : at(t1)]
}

/** Taille entre `min` et la place restante `max` ; null si elle reste sous `min`, même une fois rognée au bord. */
function size(value: unknown, min: number, max: number): number | null {
  const n = toNumber(value)
  if (n === null || n < min) return null
  const out = round1(Math.min(n, max))
  return out < min ? null : out
}

const distance = (a: SketchPoint, b: SketchPoint) => Math.hypot(a[0] - b[0], a[1] - b[1])

const INKS: Record<string, SketchInk> = {
  blue: 'blue',
  blau: 'blue',
  red: 'red',
  rot: 'red',
  green: 'green',
  grün: 'green',
  gruen: 'green',
  black: 'black',
  schwarz: 'black',
}

function ink(value: unknown): SketchInk | undefined {
  return typeof value === 'string' ? lookup(INKS, value.trim().toLowerCase()) : undefined
}

const TWO_POLES: readonly SketchTwoPole[] = ['spring', 'damper', 'resistor', 'capacitor', 'inductor', 'voltage_source', 'current_source']

/** Noms reconnus pour chaque élément (le modèle répond parfois en allemand). */
const KINDS: Record<string, SketchItem['kind']> = {
  line: 'line',
  linie: 'line',
  arrow: 'arrow',
  pfeil: 'arrow',
  force: 'arrow',
  kraft: 'arrow',
  vector: 'arrow',
  rect: 'rect',
  rectangle: 'rect',
  rechteck: 'rect',
  circle: 'circle',
  kreis: 'circle',
  polyline: 'polyline',
  polygon: 'polyline',
  curve: 'curve',
  kurve: 'curve',
  text: 'text',
  festlager: 'festlager',
  loslager: 'loslager',
  einspannung: 'einspannung',
  moment: 'moment',
  spring: 'spring',
  feder: 'spring',
  damper: 'damper',
  dämpfer: 'damper',
  daempfer: 'damper',
  resistor: 'resistor',
  widerstand: 'resistor',
  capacitor: 'capacitor',
  kondensator: 'capacitor',
  inductor: 'inductor',
  spule: 'inductor',
  voltage_source: 'voltage_source',
  spannungsquelle: 'voltage_source',
  current_source: 'current_source',
  stromquelle: 'current_source',
  ground: 'ground',
  erde: 'ground',
  node: 'node',
  knoten: 'node',
  dim: 'dim',
  bemaßung: 'dim',
  bemassung: 'dim',
  axes: 'axes',
  achsen: 'axes',
}

/** Retire les champs facultatifs absents : objets plus simples à comparer et à enregistrer. */
function compact<T extends Record<string, unknown>>(item: T): T {
  for (const key of Object.keys(item)) if (item[key] === undefined || item[key] === '') delete item[key]
  return item
}

function label(value: unknown): string | undefined {
  return plainLabel(value, L.label) || undefined
}

/**
 * Points d'une ligne brisée ou d'une courbe ; null si l'un d'eux sort du cadre au-delà de la tolérance. Au-delà de
 * HANDNOTE_LIMITS.points, un point sur k est gardé, régulièrement, premier et dernier compris : la courbe garde toute
 * sa longueur au lieu d'être tronquée.
 */
function points(value: unknown): SketchPoint[] | null {
  const raw = list(value)
    .map(rawPoint)
    .filter((p): p is SketchPoint => p !== null)
  if (raw.some(outside)) return null
  const all = raw.map(inGrid)
  if (all.length <= L.points) return all
  const kept: SketchPoint[] = []
  for (let i = 0; i < L.points; i++) {
    const p = all[Math.round((i * (all.length - 1)) / (L.points - 1))]
    if (p) kept.push(p)
  }
  return kept
}

/** Un élément de croquis validé, ou null s'il est inconnu, incomplet ou dégénéré. */
export function parseSketchItem(raw: unknown): SketchItem | null {
  if (!isRecord(raw)) return null
  const kind = lookup(KINDS, String(raw.kind ?? raw.type ?? '').trim().toLowerCase())
  if (!kind) return null

  if (kind === 'line' || kind === 'arrow' || kind === 'dim' || (TWO_POLES as readonly string[]).includes(kind)) {
    let from: SketchPoint | null
    let to: SketchPoint | null
    if (kind === 'line' || kind === 'arrow') {
      // Trait ou force qui sort du cadre : découpé par le cadre, sa direction est gardée.
      const a = rawPoint(raw.from)
      const b = rawPoint(raw.to)
      const clipped = a && b ? clipSegment(a, b) : null
      ;[from, to] = clipped ?? [null, null]
    } else {
      // Cote ou composant : sa longueur compte (valeur de la cote, place du symbole), on ne le raccourcit pas.
      from = point(raw.from)
      to = point(raw.to)
    }
    const minLength = kind === 'line' || kind === 'arrow' || kind === 'dim' ? 1 : 3
    if (!from || !to || distance(from, to) < minLength) return null
    if (kind === 'line') {
      const dashdot = raw.dashdot === true
      return compact({ kind, from, to, dashed: raw.dashed === true && !dashdot ? true : undefined, dashdot: dashdot || undefined, color: ink(raw.color) })
    }
    if (kind === 'arrow') return compact({ kind, from, to, label: label(raw.label), color: ink(raw.color) })
    if (kind === 'dim') return { kind, from, to, label: label(raw.label) ?? '' }
    return compact({ kind: kind as SketchTwoPole, from, to, label: label(raw.label) })
  }

  if (kind === 'polyline' || kind === 'curve') {
    const pts = points(raw.points)
    if (!pts || pts.length < 2) return null
    if (kind === 'curve') return compact({ kind, points: pts, color: ink(raw.color) })
    return compact({ kind, points: pts, closed: raw.closed === true && pts.length >= 3 ? true : undefined, color: ink(raw.color) })
  }

  const at = point(raw.at)
  if (!at) return null
  switch (kind) {
    case 'rect': {
      const w = size(raw.w, 0.3, GRID_W - at[0])
      const h = size(raw.h, 0.3, GRID_H - at[1])
      if (w === null || h === null) return null
      return compact({ kind, at, w, h, hatch: raw.hatch === true ? true : undefined, label: label(raw.label), color: ink(raw.color) })
    }
    case 'circle': {
      const r = size(raw.r, 0.3, 30)
      if (r === null) return null
      return compact({ kind, at, r, label: label(raw.label), color: ink(raw.color) })
    }
    case 'text': {
      const text = plainLabel(raw.text, L.text)
      if (!text) return null
      return compact({ kind, at, text, color: ink(raw.color) })
    }
    case 'festlager':
    case 'loslager':
      return { kind, at }
    case 'einspannung':
      return { kind, at, side: raw.side === 'right' || raw.side === 'rechts' ? 'right' : 'left' }
    case 'moment':
      return compact({
        kind,
        at,
        r: size(raw.r, 1.5, 15) ?? 4,
        ccw: raw.ccw !== false,
        label: label(raw.label),
        color: ink(raw.color),
      })
    case 'ground':
      return { kind, at }
    case 'node':
      return compact({ kind, at, label: label(raw.label) })
    case 'axes': {
      const w = size(raw.w, 3, GRID_W - at[0])
      const h = size(raw.h, 3, at[1])
      if (w === null || h === null) return null
      return compact({ kind, at, w, h, x: label(raw.x), y: label(raw.y) })
    }
    default:
      return null
  }
}

export function parseSketch(raw: unknown): Sketch | null {
  if (!isRecord(raw)) return null
  const items = list(raw.items)
    .map(parseSketchItem)
    .filter((item): item is SketchItem => item !== null)
    .slice(0, L.items)
  if (items.length === 0) return null
  return { caption: cleanText(raw.caption, L.caption), items }
}

export function parseMindMap(raw: unknown): MindMap | null {
  if (!isRecord(raw)) return null
  const center = plainLabel(raw.center, L.mapCenter)
  const branches = list(raw.branches)
    .filter(isRecord)
    .map((b) => ({
      label: plainLabel(b.label, L.branchLabel),
      children: list(b.children)
        .map((c) => plainLabel(c, L.child))
        .filter(Boolean)
        .slice(0, L.children),
    }))
    .filter((b) => b.label !== '')
    .slice(0, L.branches)
  if (!center || branches.length < 2) return null
  return { center, branches }
}

function parseFormula(raw: unknown): HandNoteFormula | null {
  if (typeof raw === 'string') {
    const tex = cleanTex(raw)
    return tex ? { tex, legend: '' } : null
  }
  if (!isRecord(raw)) return null
  const tex = cleanTex(raw.tex)
  return tex ? { tex, legend: cleanText(raw.legend, L.legend) } : null
}

/**
 * Contenu d'une note validé et nettoyé, ou null : pas de titre, ou rien à écrire sur la page.
 * Sert pour la réponse de l'IA, pour une note relue d'une sauvegarde et avant chaque affichage.
 */
export function parseHandNote(raw: unknown): HandNoteContent | null {
  if (!isRecord(raw)) return null
  const title = cleanText(raw.title, L.title)
  if (!title) return null
  const idea = cleanText(raw.idea, L.idea)
  const formulas = list(raw.formulas)
    .map(parseFormula)
    .filter((f): f is HandNoteFormula => f !== null)
    .slice(0, L.formulas)
  const steps = list(raw.steps)
    .map((s) => cleanText(s, L.step))
    .filter(Boolean)
    .slice(0, L.steps)
  const rawTrap = isRecord(raw.trap) ? raw.trap : null
  const wrong = rawTrap ? cleanText(rawTrap.wrong, L.trap) : ''
  const right = rawTrap ? cleanText(rawTrap.right, L.trap) : ''
  const sketch = parseSketch(raw.sketch)
  const map = parseMindMap(raw.map)
  if (!idea && steps.length === 0 && formulas.length === 0 && !sketch && !map) return null

  // Champ par champ, comme à l'affichage : un dollar isolé de l'idée ne s'apparie pas avec celui d'une étape.
  const searchable = [idea, ...steps]
  const highlights = [
    ...new Set(
      list(raw.highlights)
        .map((h) => plainLabel(h, L.highlight))
        .filter((h) => h.length >= 2 && searchable.some((field) => appearsIn(field, h))),
    ),
  ].slice(0, L.highlights)

  return {
    title,
    idea,
    highlights,
    formulas,
    steps,
    trap: wrong && right ? { wrong, right } : null,
    tip: cleanText(raw.tip, L.tip),
    check: cleanText(raw.check, L.check),
    sketch,
    map,
  }
}

// ---------------------------------------------------------------------------
// Carte mentale : mise en page en arbre, lisible même sur un téléphone. Le thème à gauche, les branches en colonne,
// leurs feuilles à droite (comme une accolade de cahier). Unités de la grille ; largeur au moins 100, hauteur ajustée.

/** Largeur approximative d'un texte en écriture manuscrite (unités de la grille). */
export function handTextWidth(text: string, size: number, bold = false): number {
  return text.length * size * (bold ? 0.61 : 0.56)
}

export interface MapNode {
  lines: string[]
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
  /** Taille de police (unités de la grille). */
  size: number
}

export interface MapLayout {
  width: number
  height: number
  center: MapNode & { w: number; h: number }
  branches: Array<{ node: MapNode; width: number; children: MapNode[] }>
}

/** Coupe un texte en lignes de `max` caractères au plus (mots entiers), sur `maxLines` lignes. Un mot trop long reste entier. */
export function wrapWords(text: string, max: number, maxLines = 2): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length <= max || current === '') current = candidate
    else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  const lastLine = kept[maxLines - 1] ?? ''
  kept[maxLines - 1] = `${cut(lastLine, Math.max(max - 1, 1)).trimEnd()}…`
  return kept
}

export const MAP_FONT = { center: 4.2, branch: 3.7, child: 3.3 } as const
const LINE = 1.25
const PAD = 2
const CHILD_GAP = 1.2
const BRANCH_GAP = 3.5

const widest = (lines: string[], size: number, bold = false) => Math.max(0, ...lines.map((l) => handTextWidth(l, size, bold)))

export function layoutMindMap(map: MindMap): MapLayout {
  // Libellés jamais tronqués (déjà bornés à la lecture) : la carte grandit avec eux.
  const centerLines = wrapWords(map.center, 12, Infinity)
  const cw = widest(centerLines, MAP_FONT.center, true) + 7
  const ch = centerLines.length * LINE * MAP_FONT.center + 4.5
  const branchX = PAD + cw + 9
  const branches = map.branches.map((b) => ({
    lines: wrapWords(b.label, 16, Infinity),
    children: b.children.map((c) => wrapWords(c, 24, Infinity)),
  }))
  const bw = Math.max(0, ...branches.map((b) => widest(b.lines, MAP_FONT.branch, true)))
  const childX = branchX + bw + 8
  const childW = Math.max(0, ...branches.flatMap((b) => b.children.map((c) => widest(c, MAP_FONT.child))))
  const width = Math.max(100, Math.ceil(childX + childW + PAD))

  const childHeight = (lines: string[]) => lines.length * LINE * MAP_FONT.child + CHILD_GAP
  const blocks = branches.map((b) => {
    const labelH = b.lines.length * LINE * MAP_FONT.branch
    const childrenH = b.children.reduce((h, c) => h + childHeight(c), 0)
    return { ...b, inner: Math.max(labelH, childrenH) }
  })
  const content = blocks.reduce((h, b) => h + b.inner, 0) + BRANCH_GAP * Math.max(0, blocks.length - 1)
  const height = Math.ceil(Math.max(content, ch) + 2 * PAD + 2)
  let top = (height - content) / 2

  const laid: MapLayout['branches'] = blocks.map((b) => {
    const y = top + b.inner / 2
    const childrenH = b.children.reduce((h, c) => h + childHeight(c), 0)
    let childTop = y - childrenH / 2
    const children = b.children.map((lines) => {
      const h = childHeight(lines)
      const node: MapNode = { lines, x: round1(childX), y: round1(childTop + h / 2), anchor: 'start', size: MAP_FONT.child }
      childTop += h
      return node
    })
    top += b.inner + BRANCH_GAP
    return {
      node: { lines: b.lines, x: round1(branchX), y: round1(y), anchor: 'start', size: MAP_FONT.branch },
      width: round1(widest(b.lines, MAP_FONT.branch, true)),
      children,
    }
  })

  return {
    width,
    height,
    center: { lines: centerLines, x: round1(PAD + cw / 2), y: round1(height / 2), anchor: 'middle', size: MAP_FONT.center, w: round1(cw), h: round1(ch) },
    branches: laid,
  }
}
