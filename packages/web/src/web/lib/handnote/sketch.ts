import rough from 'roughjs'
import type { Drawable, Options } from 'roughjs/bin/core'
import type { Sketch, SketchInk, SketchItem, SketchPoint, SketchTwoPole } from './types'
import { GRID_H, GRID_W, handTextWidth, labelParts, type LabelPart, type MapLayout, type MapNode } from './handnote'

/*
  Dessin à main levée d'un croquis décrit par l'IA, et d'une carte mentale. Fonctions pures : même croquis et même
  graine → mêmes tracés (roughjs, option `seed`). Le résultat est une « scène » (chemins SVG et textes) que le composant
  React affiche ; aucun SVG venu de l'IA n'est jamais inséré.
  Symboles : appuis et encastrement comme dans les cours de mécanique allemands ; dipôles selon DIN EN 60617
  (résistance = rectangle, bobine = rectangle plein, source de tension = cercle traversé par le fil).
*/

/** Une unité de la grille de l'IA = SCALE unités du dessin (viewBox de 600 × 360). */
export const SCALE = 6

/** Encres sur papier crème : contraste ≥ 4,5:1 pour toutes. */
export const INK: Record<SketchInk, string> = {
  blue: '#2a46a8',
  red: '#b8302e',
  green: '#1f6f43',
  black: '#33363d',
}

export interface ScenePath {
  d: string
  stroke: string
  strokeWidth: number
  fill: string
  /** Pointillés (`stroke-dasharray`), pour les traits cachés et les axes de symétrie. */
  dash?: string
}

export interface SceneText {
  x: number
  y: number
  parts: LabelPart[]
  anchor: 'start' | 'middle' | 'end'
  color: string
  /** Taille de police en unités du dessin. */
  size: number
  weight?: number
}

export interface Scene {
  /** Origine du viewBox : négative si un symbole ou une légende dépasse à gauche ou en haut du cadre. */
  x: number
  y: number
  width: number
  height: number
  paths: ScenePath[]
  texts: SceneText[]
}

/** Nombres d'un chemin roughjs (commandes absolues M, L, C : les nombres vont par paires x, y). */
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi
/** Marge ajoutée du côté où le dessin dépasse, en unités du dessin (épaisseur d'un trait et tremblé). */
const OVERFLOW_PAD = 4

type V = readonly [number, number]
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]]
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]]
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k]
const len = (a: V) => Math.hypot(a[0], a[1])
const unit = (a: V): V => {
  const l = len(a) || 1
  return [a[0] / l, a[1] / l]
}
const perp = (a: V): V => [-a[1], a[0]]
const rotate = (a: V, deg: number): V => {
  const r = (deg * Math.PI) / 180
  return [a[0] * Math.cos(r) - a[1] * Math.sin(r), a[0] * Math.sin(r) + a[1] * Math.cos(r)]
}

/** Largeur approximative d'un texte (police manuscrite), en unités de la grille. */
export function textWidth(text: string, size: number, bold = false): number {
  return handTextWidth(text, size, bold)
}

/** Côté où écrire la légende d'un élément orienté selon `u` : au-dessus s'il est plutôt horizontal, à droite sinon. */
function labelSide(u: V): V {
  const n = perp(u)
  if (Math.abs(u[0]) >= Math.abs(u[1])) return n[1] <= 0 ? n : mul(n, -1)
  return n[0] >= 0 ? n : mul(n, -1)
}

/** Stylo : enchaîne les tracés roughjs avec une graine différente par trait, mais reproductible. */
class Pen {
  private readonly gen = rough.generator()
  private count = 0
  readonly paths: ScenePath[] = []
  readonly texts: SceneText[] = []

  private readonly seed: number
  /** Boîtes des textes (x0, y0, x1, y1) en unités du dessin, pour le cadrage final. */
  private readonly boxes: Array<readonly [number, number, number, number]> = []

  constructor(
    seed: number,
    private readonly width: number,
    private readonly height: number,
    /** Agrandit les légendes (petit écran) sans changer le dessin. */
    private readonly labelScale = 1,
  ) {
    // Une graine non finie (NaN, Infinity) donnerait un dessin différent à chaque affichage : on la fixe, comme backup.ts.
    this.seed = Number.isFinite(seed) ? seed : 1
  }

  private options(extra: Options): Options {
    this.count += 1
    // roughjs prend Math.random() pour une graine nulle : elle ne l'est jamais ici.
    const seed = ((Math.abs(Math.trunc(this.seed)) % 2_000_000_000) + this.count * 7919) % 2_147_483_646 + 1
    return { seed, roughness: 0.85, bowing: 0.7, strokeWidth: 2, ...extra }
  }

  private push(drawable: Drawable, dash?: string) {
    for (const p of this.gen.toPaths(drawable)) {
      this.paths.push({ d: p.d, stroke: p.stroke, strokeWidth: p.strokeWidth, fill: p.fill ?? 'none', ...(dash ? { dash } : {}) })
    }
  }

  line(a: V, b: V, color: string, opts: { width?: number; dash?: 'dashed' | 'dashdot'; single?: boolean } = {}) {
    this.push(
      this.gen.line(a[0] * SCALE, a[1] * SCALE, b[0] * SCALE, b[1] * SCALE, this.options({
        stroke: color,
        strokeWidth: opts.width ?? 2,
        disableMultiStroke: opts.single === true || opts.dash !== undefined,
      })),
      opts.dash === 'dashed' ? '9 7' : opts.dash === 'dashdot' ? '16 5 2.5 5' : undefined,
    )
  }

  polyline(points: readonly V[], color: string, opts: { closed?: boolean; width?: number; fill?: string; hatch?: boolean } = {}) {
    const scaled = points.map((p): [number, number] => [p[0] * SCALE, p[1] * SCALE])
    const options = this.options({
      stroke: color,
      strokeWidth: opts.width ?? 2,
      ...(opts.fill ? { fill: opts.fill, fillStyle: opts.hatch ? 'hachure' : 'solid', hachureGap: 7, fillWeight: 1.1 } : {}),
    })
    this.push(opts.closed ? this.gen.polygon(scaled, options) : this.gen.linearPath(scaled, options))
  }

  curve(points: readonly V[], color: string, width = 2) {
    if (points.length < 3) {
      const [a, b] = points
      if (a && b) this.line(a, b, color, { width })
      return
    }
    this.push(this.gen.curve(points.map((p): [number, number] => [p[0] * SCALE, p[1] * SCALE]), this.options({ stroke: color, strokeWidth: width })))
  }

  rectangle(at: V, w: number, h: number, color: string, opts: { hatch?: boolean; solid?: boolean; width?: number } = {}) {
    const fill = opts.hatch || opts.solid ? color : undefined
    this.push(
      this.gen.rectangle(at[0] * SCALE, at[1] * SCALE, w * SCALE, h * SCALE, this.options({
        stroke: color,
        strokeWidth: opts.width ?? 2,
        ...(fill ? { fill, fillStyle: opts.solid ? 'solid' : 'hachure', hachureGap: 7, fillWeight: 1.1 } : {}),
      })),
    )
  }

  /** Polygone orienté (rectangle d'un dipôle) : coins donnés. */
  quad(corners: readonly V[], color: string, opts: { solid?: boolean } = {}) {
    this.polyline(corners, color, { closed: true, ...(opts.solid ? { fill: color } : {}) })
  }

  circle(center: V, r: number, color: string, opts: { solid?: boolean; width?: number } = {}) {
    this.push(
      this.gen.circle(center[0] * SCALE, center[1] * SCALE, 2 * r * SCALE, this.options({
        stroke: color,
        strokeWidth: opts.width ?? 2,
        ...(opts.solid ? { fill: color, fillStyle: 'solid' } : {}),
      })),
    )
  }

  ellipse(center: V, w: number, h: number, color: string) {
    this.push(this.gen.ellipse(center[0] * SCALE, center[1] * SCALE, w * SCALE, h * SCALE, this.options({ stroke: color, strokeWidth: 2 })))
  }

  /** Pointe ouverte (V) en `tip`, la flèche venant de la direction `dir` (unitaire, sens du mouvement). */
  head(tip: V, dir: V, color: string, length = 2.4, width = 2.2) {
    const back = mul(dir, -1)
    this.line(tip, add(tip, mul(rotate(back, 26), length)), color, { width, single: true })
    this.line(tip, add(tip, mul(rotate(back, -26), length)), color, { width, single: true })
  }

  /** Pointe pleine (cotes). */
  solidHead(tip: V, dir: V, color: string, length = 1.8) {
    const back = mul(dir, -1)
    this.polyline([tip, add(tip, mul(rotate(back, 18), length)), add(tip, mul(rotate(back, -18), length))], color, { closed: true, fill: color, width: 1 })
  }

  /** Taille réelle d'une légende de taille `base` (agrandie sur petit écran) : sert aux décisions de placement. */
  labelSize(base: number): number {
    return base * this.labelScale
  }

  /**
   * Texte centré verticalement sur `at`. Ramené dans le cadre : une légende près du bord ne sort pas du dessin.
   * `grow` faux : la taille ne suit pas l'agrandissement des légendes (texte libre placé par l'IA, sans contrôle de
   * collision : agrandi, il recouvrirait ses voisins).
   */
  text(at: V, value: string, color: string, baseSize: number, anchor: SceneText['anchor'] = 'middle', weight?: number, grow = true) {
    if (!value) return
    const plain = value.replace(/[_^{}]/g, '')
    const bold = (weight ?? 400) >= 600
    const margin = 0.6
    let size = grow ? baseSize * this.labelScale : baseSize
    let w = textWidth(plain, size, bold)
    // Plus large que le cadre (texte libre de 40 à 60 caractères) : la police rétrécit jusqu'à 60 %, le reste est
    // rattrapé par le cadrage de scene().
    const room = this.width - 2 * margin
    if (w > room) {
      size = Math.max(size * 0.6, (size * room) / w)
      w = textWidth(plain, size, bold)
    }
    let x = at[0]
    if (anchor === 'middle') x = Math.min(Math.max(x, w / 2 + margin), this.width - w / 2 - margin)
    else if (anchor === 'start') x = Math.min(Math.max(x, margin), this.width - w - margin)
    else x = Math.max(Math.min(x, this.width - margin), w + margin)
    const y = Math.min(Math.max(at[1], size * 0.75), this.height - size * 0.35)
    const left = anchor === 'middle' ? x - w / 2 : anchor === 'start' ? x : x - w
    this.boxes.push([left * SCALE, (y - size * 0.5) * SCALE, (left + w) * SCALE, (y + size * 0.6) * SCALE])
    this.texts.push({
      x: Math.round(x * SCALE * 10) / 10,
      y: Math.round((y + size * 0.35) * SCALE * 10) / 10,
      parts: labelParts(value),
      anchor,
      color,
      size: Math.round(size * SCALE * 10) / 10,
      ...(weight ? { weight } : {}),
    })
  }

  /**
   * Le cadre est la grille ; si un symbole posé au bord (appui, encastrement, masse) ou une légende en dépasse, le viewBox
   * s'agrandit de ce côté pour que rien ne soit coupé. Le dessin garde ses proportions et rétrécit un peu à l'écran.
   */
  scene(): Scene {
    const w = this.width * SCALE
    const h = this.height * SCALE
    let x0 = 0
    let y0 = 0
    let x1 = w
    let y1 = h
    const grow = (x: number, y: number) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
    for (const path of this.paths) {
      const n = path.d.match(NUMBER) ?? []
      for (let i = 0; i + 1 < n.length; i += 2) grow(Number(n[i]), Number(n[i + 1]))
    }
    for (const [a, b, c, d] of this.boxes) {
      grow(a, b)
      grow(c, d)
    }
    // Le tremblé de roughjs dépasse de quelques unités au bord : en dessous de la marge, le cadre ne bouge pas.
    const r = (v: number) => Math.round(v * 10) / 10
    x0 = x0 < -OVERFLOW_PAD ? r(x0 - OVERFLOW_PAD) : 0
    y0 = y0 < -OVERFLOW_PAD ? r(y0 - OVERFLOW_PAD) : 0
    x1 = x1 > w + OVERFLOW_PAD ? r(x1 + OVERFLOW_PAD) : w
    y1 = y1 > h + OVERFLOW_PAD ? r(y1 + OVERFLOW_PAD) : h
    return { x: x0, y: y0, width: r(x1 - x0), height: r(y1 - y0), paths: this.paths, texts: this.texts }
  }
}

const LABEL = 3.6
const SMALL = 3.1

/** Largeur réelle d'une légende (indices sans leurs signes, taille agrandie sur petit écran), comme Pen.text la mesure. */
function labelWidth(pen: Pen, label: string, base: number): number {
  return textWidth(label.replace(/[_^{}]/g, ''), pen.labelSize(base))
}

/**
 * Légende à côté d'un élément plutôt vertical, qui commence à `offset` de son axe : du côté `side`, ou de l'autre côté
 * si elle n'y tient pas dans le cadre (sinon le cadrage la ramènerait sur le trait).
 */
function besideLabel(pen: Pen, at: V, side: V, offset: number, label: string, color: string, base: number) {
  const w = labelWidth(pen, label, base)
  const margin = 0.6
  let right = side[0] > 0
  if (right && at[0] + offset + w > GRID_W - margin && at[0] - offset - w >= margin) right = false
  else if (!right && at[0] - offset - w < margin && at[0] + offset + w <= GRID_W - margin) right = true
  pen.text([at[0] + (right ? offset : -offset), at[1]], label, color, base, right ? 'start' : 'end')
}

/**
 * Légende d'une flèche : derrière la queue, écartée de la moitié de son encombrement le long de l'axe, pour que le fût
 * ne la traverse jamais (la pointe touche la structure, la queue reste dégagée). Sans place derrière la queue (bord du
 * cadre), à côté du fût, en son milieu.
 */
function arrowLabel(pen: Pen, from: V, to: V, label: string, color: string) {
  const u = unit(sub(to, from))
  const size = pen.labelSize(LABEL)
  const w = labelWidth(pen, label, LABEL)
  const gap = 1.2
  const behind = add(from, mul(u, -((w / 2) * Math.abs(u[0]) + (size * 0.6) * Math.abs(u[1]) + gap)))
  const margin = 0.6
  const fits =
    behind[0] - w / 2 >= margin && behind[0] + w / 2 <= GRID_W - margin && behind[1] >= size * 0.75 && behind[1] <= GRID_H - size * 0.35
  if (fits) {
    pen.text(behind, label, color, LABEL)
    return
  }
  const side = labelSide(u)
  const mid: V = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  if (Math.abs(u[0]) >= Math.abs(u[1])) pen.text(add(mid, mul(side, size * 0.6 + gap)), label, color, LABEL)
  else besideLabel(pen, mid, side, gap, label, color, LABEL)
}

/** Repère local d'un élément entre deux points : abscisse le long de l'axe, ordonnée sur la normale. */
function frame(from: SketchPoint, to: SketchPoint) {
  const u = unit(sub(to, from))
  const n = perp(u)
  const length = len(sub(to, from))
  const at = (s: number, t = 0): V => add(add(from, mul(u, s)), mul(n, t))
  return { u, n, length, at, mid: at(length / 2) }
}

function drawTwoPole(pen: Pen, item: Extract<SketchItem, { kind: SketchTwoPole }>) {
  const color = INK.black
  const { u, length, at, mid } = frame(item.from, item.to)
  const side = labelSide(u)
  let labelOffset = 2.6

  switch (item.kind) {
    case 'resistor':
    case 'inductor': {
      const body = Math.min(7, length * 0.6)
      const half = 1.3
      const s0 = (length - body) / 2
      const s1 = s0 + body
      pen.line(item.from, at(s0), color)
      pen.line(at(s1), item.to, color)
      pen.quad([at(s0, -half), at(s1, -half), at(s1, half), at(s0, half)], color, { solid: item.kind === 'inductor' })
      labelOffset = half + 2.4
      break
    }
    case 'capacitor': {
      const gap = 1.3
      const plate = 2.6
      const s0 = length / 2 - gap / 2
      const s1 = length / 2 + gap / 2
      pen.line(item.from, at(s0), color)
      pen.line(at(s1), item.to, color)
      pen.line(at(s0, -plate), at(s0, plate), color, { width: 2.6 })
      pen.line(at(s1, -plate), at(s1, plate), color, { width: 2.6 })
      labelOffset = plate + 2.2
      break
    }
    case 'voltage_source':
    case 'current_source': {
      const r = Math.min(2.8, length * 0.3)
      const s0 = length / 2 - r
      const s1 = length / 2 + r
      pen.line(item.from, at(s0), color)
      pen.line(at(s1), item.to, color)
      pen.circle(mid, r, color)
      if (item.kind === 'voltage_source') pen.line(at(s0), at(s1), color, { single: true })
      else pen.line(at(length / 2, -r), at(length / 2, r), color, { single: true })
      labelOffset = r + 2.4
      break
    }
    case 'spring': {
      const lead = length * 0.18
      const teeth = 6
      const amp = 1.4
      const body = length - 2 * lead
      const pts: V[] = [item.from, at(lead)]
      for (let k = 0; k < teeth; k++) pts.push(at(lead + (body * (k + 0.5)) / teeth, k % 2 === 0 ? -amp : amp))
      pts.push(at(length - lead), item.to)
      pen.polyline(pts, color)
      labelOffset = amp + 2.4
      break
    }
    case 'damper': {
      const s0 = length * 0.36
      const s1 = length * 0.64
      const piston = length * 0.52
      pen.line(item.from, at(s0), color)
      pen.polyline([at(s1, -1.9), at(s0, -1.9), at(s0, 1.9), at(s1, 1.9)], color)
      pen.line(at(piston, -1.3), at(piston, 1.3), color, { width: 2.4 })
      pen.line(at(piston), item.to, color)
      labelOffset = 1.9 + 2.4
      break
    }
    default:
      return
  }
  if (!item.label) return
  if (Math.abs(side[0]) > Math.abs(side[1])) {
    // Élément plutôt vertical : légende à côté, qui commence au bord du symbole.
    besideLabel(pen, mid, side, labelOffset - 1.4, item.label, INK.blue, LABEL)
  } else {
    // Élément plutôt horizontal : légende au-dessus, un peu plus haut si elle a un indice.
    const descent = /[_]/.test(item.label) ? 0.8 : 0
    const growth = 0.6 * (pen.labelSize(LABEL) - LABEL)
    pen.text(add(mid, mul(side, labelOffset + descent + growth)), item.label, INK.blue, LABEL)
  }
}

function drawItem(pen: Pen, item: SketchItem) {
  switch (item.kind) {
    case 'line': {
      const dash = item.dashdot ? 'dashdot' : item.dashed ? 'dashed' : undefined
      pen.line(item.from, item.to, INK[item.color ?? 'black'], { dash, width: dash ? 1.6 : 2 })
      return
    }
    case 'arrow': {
      const color = INK[item.color ?? 'red']
      const dir = unit(sub(item.to, item.from))
      const length = len(sub(item.to, item.from))
      pen.line(item.from, item.to, color, { width: 2.3 })
      pen.head(item.to, dir, color, Math.min(2.6, Math.max(1.2, length * 0.35)))
      if (item.label) arrowLabel(pen, item.from, item.to, item.label, color)
      return
    }
    case 'rect': {
      const color = INK[item.color ?? 'black']
      pen.rectangle(item.at, item.w, item.h, color, { hatch: item.hatch })
      if (item.label) {
        const size = pen.labelSize(LABEL)
        const inside = item.h >= size + 1.4 && item.w >= labelWidth(pen, item.label, LABEL) + 1.5 && !item.hatch
        const below = item.at[1] + item.h + size * 0.9
        const pos: V = inside
          ? [item.at[0] + item.w / 2, item.at[1] + item.h / 2]
          : below <= GRID_H - 0.5
            ? [item.at[0] + item.w / 2, below]
            : [item.at[0] + item.w / 2, item.at[1] - size * 0.8]
        pen.text(pos, item.label, INK.blue, LABEL)
      }
      return
    }
    case 'circle': {
      const color = INK[item.color ?? 'black']
      pen.circle(item.at, item.r, color)
      if (item.label) {
        const inside = item.r >= pen.labelSize(LABEL) * 0.97 && 2 * item.r >= labelWidth(pen, item.label, LABEL) + 1
        if (inside) pen.text(item.at, item.label, INK.blue, LABEL)
        else pen.text([item.at[0] + item.r + 1, item.at[1]], item.label, INK.blue, LABEL, 'start')
      }
      return
    }
    case 'polyline':
      pen.polyline(item.points, INK[item.color ?? 'black'], { closed: item.closed })
      return
    case 'curve':
      pen.curve(item.points, INK[item.color ?? 'blue'])
      return
    case 'text':
      pen.text(item.at, item.text, INK[item.color ?? 'blue'], LABEL, 'middle', undefined, false)
      return
    case 'festlager':
    case 'loslager': {
      const color = INK.black
      const [x, y] = item.at
      const base = y + (item.kind === 'festlager' ? 4.2 : 3.6)
      pen.polyline([item.at, [x - 3, base], [x + 3, base]], color, { closed: true })
      pen.circle(item.at, 0.6, color, { width: 1.6 })
      const ground = item.kind === 'festlager' ? base : base + 1.2
      pen.line([x - 4.6, ground], [x + 4.6, ground], color)
      for (let k = 0; k < 6; k++) {
        const gx = x - 4 + k * 1.75
        pen.line([gx, ground], [gx - 1.3, ground + 1.5], color, { width: 1.3, single: true })
      }
      return
    }
    case 'einspannung': {
      const color = INK.black
      const [x, y] = item.at
      const toward = item.side === 'left' ? -1 : 1
      pen.line([x, y - 5.5], [x, y + 5.5], color, { width: 2.8 })
      for (let k = 0; k < 7; k++) {
        const hy = y - 5 + k * 1.65
        pen.line([x, hy], [x + toward * 1.6, hy + 1.6], color, { width: 1.3, single: true })
      }
      return
    }
    case 'moment': {
      const color = INK[item.color ?? 'red']
      const start = item.ccw ? -40 : 230
      const end = item.ccw ? 230 : -40
      const steps = 14
      const pts: V[] = []
      for (let k = 0; k <= steps; k++) {
        const a = ((start + ((end - start) * k) / steps) * Math.PI) / 180
        pts.push([item.at[0] + item.r * Math.cos(a), item.at[1] - item.r * Math.sin(a)])
      }
      pen.curve(pts, color, 2.2)
      const a = (end * Math.PI) / 180
      const tangent: V = item.ccw ? [-Math.sin(a), -Math.cos(a)] : [Math.sin(a), Math.cos(a)]
      const tip = pts[pts.length - 1]
      if (tip) pen.head(tip, unit(tangent), color, 1.9)
      if (item.label) pen.text([item.at[0] + item.r * 0.75 + 1.2, item.at[1] - item.r * 0.75 - 1.4], item.label, color, LABEL, 'start')
      return
    }
    case 'ground': {
      const color = INK.black
      const [x, y] = item.at
      pen.line(item.at, [x, y + 1.6], color)
      pen.line([x - 2.6, y + 1.6], [x + 2.6, y + 1.6], color, { width: 2.4 })
      pen.line([x - 1.6, y + 2.6], [x + 1.6, y + 2.6], color, { width: 2 })
      pen.line([x - 0.7, y + 3.6], [x + 0.7, y + 3.6], color, { width: 1.8 })
      return
    }
    case 'node':
      pen.circle(item.at, 0.75, INK.black, { solid: true })
      if (item.label) pen.text([item.at[0] + 1.4, item.at[1] - 1.8], item.label, INK.blue, LABEL, 'start')
      return
    case 'dim': {
      const color = INK.black
      const { u, n, length, mid } = frame(item.from, item.to)
      pen.line(item.from, item.to, color, { width: 1.4, single: true })
      pen.line(add(item.from, mul(n, -1.6)), add(item.from, mul(n, 1.6)), color, { width: 1.3, single: true })
      pen.line(add(item.to, mul(n, -1.6)), add(item.to, mul(n, 1.6)), color, { width: 1.3, single: true })
      if (length >= 4) {
        pen.solidHead(item.to, u, color)
        pen.solidHead(item.from, mul(u, -1), color)
      }
      if (item.label) {
        const side = labelSide(u)
        // Cote plutôt verticale : légende qui commence à côté de la ligne ; plutôt horizontale : au-dessus, sans la toucher.
        if (Math.abs(u[1]) > Math.abs(u[0])) besideLabel(pen, mid, side, 1.2, item.label, INK.blue, SMALL)
        else pen.text(add(mid, mul(side, 0.6 * pen.labelSize(SMALL) + 0.7)), item.label, INK.blue, SMALL)
      }
      return
    }
    case 'axes': {
      const color = INK.black
      const [x, y] = item.at
      const xEnd: V = [x + item.w, y]
      const yEnd: V = [x, y - item.h]
      pen.line(item.at, xEnd, color)
      pen.line(item.at, yEnd, color)
      pen.head(xEnd, [1, 0], color, 1.8, 1.8)
      pen.head(yEnd, [0, -1], color, 1.8, 1.8)
      if (item.x) {
        const fits = xEnd[0] + 1.2 + labelWidth(pen, item.x, SMALL) <= GRID_W
        pen.text(fits ? [xEnd[0] + 1.2, y] : [xEnd[0], y + pen.labelSize(SMALL) * 1.1], item.x, INK.blue, SMALL, fits ? 'start' : 'end')
      }
      if (item.y) pen.text([x + 1.4, yEnd[1] + 0.6], item.y, INK.blue, SMALL, 'start')
      return
    }
    default:
      drawTwoPole(pen, item)
  }
}

/** Scène d'un croquis : viewBox de 600 × 360, un tracé par trait (deux pour l'effet « repassé » des traits longs). */
export function drawSketch(sketch: Sketch, seed: number, options: { labelScale?: number } = {}): Scene {
  const pen = new Pen(seed, GRID_W, GRID_H, options.labelScale ?? 1)
  for (const item of sketch.items) drawItem(pen, item)
  return pen.scene()
}

const MAP_LINE = 1.25

function nodeTexts(pen: Pen, node: MapNode, color: string, weight?: number) {
  const step = node.size * MAP_LINE
  const first = node.y - ((node.lines.length - 1) * step) / 2
  node.lines.forEach((line, i) => pen.text([node.x, first + i * step], line, color, node.size, node.anchor, weight))
}

/** Scène d'une carte mentale mise en page par `layoutMindMap` : thème entouré, branches soulignées, feuilles reliées. */
export function drawMindMap(layout: MapLayout, seed: number): Scene {
  const pen = new Pen(seed, layout.width, layout.height)
  const c = layout.center
  pen.ellipse([c.x, c.y], c.w, c.h, INK.red)
  nodeTexts(pen, c, INK.red, 650)
  const fromCenter: V = [c.x + c.w / 2 - 0.4, c.y]

  for (const { node, width, children } of layout.branches) {
    const end: V = [node.x - 1.4, node.y]
    pen.curve([fromCenter, [(fromCenter[0] + end[0]) / 2, fromCenter[1] + (end[1] - fromCenter[1]) * 0.85], end], INK.blue)
    nodeTexts(pen, node, INK.blue, 650)
    const underline = node.y + ((node.lines.length - 1) * node.size * MAP_LINE) / 2 + node.size * 0.75
    pen.line([node.x, underline], [node.x + width, underline], INK.blue, { width: 1.5, single: true })
    const from: V = [node.x + width + 1.2, node.y]
    for (const child of children) {
      const to: V = [child.x - 1.2, child.y]
      pen.curve([from, [(from[0] + to[0]) / 2, from[1] + (to[1] - from[1]) * 0.9], to], INK.black, 1.4)
      nodeTexts(pen, child, INK.black)
    }
  }
  return pen.scene()
}
