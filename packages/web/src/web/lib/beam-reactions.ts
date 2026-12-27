/**
 * Poutre sur deux appuis : A à gauche (x = 0), B à la distance `b`. Forces
 * [F, x] vers le bas, charge répartie de q[0] (à gauche) à q[1] (à droite) sur
 * toute la longueur `l`. Moments autour de A, puis somme des forces verticales.
 */
export interface Beam {
  l: number;
  b: number;
  forces: [number, number][];
  q: [number, number];
}

export function supports({ l, b, forces, q }: Beam): { a: number; b: number } {
  const total = forces.reduce((s, [f]) => s + f, 0) + ((q[0] + q[1]) * l) / 2;
  const moment = forces.reduce((s, [f, x]) => s + f * x, 0) + (l * l * (q[0] + 2 * q[1])) / 6;
  return { a: total - moment / b, b: moment / b };
}

/** Le cas des calculateurs : appuis aux deux bouts, une force F en `a`, une charge q constante. */
export interface SimpleBeam {
  l: number;
  f: number;
  a: number;
  q: number;
}

export function beamReactions({ l, f, a, q }: SimpleBeam): { a: number; b: number } | null {
  if (![l, f, a, q].every(Number.isFinite) || l <= 0 || a < 0 || a > l) return null;
  return supports({ l, b: l, forces: [[f, a]], q: [q, q] });
}

type Point = [x: number, value: number];

/** Effort tranchant et moment fléchissant (positif = fibres du bas tendues), le long de la poutre. */
export function sectionForces(i: SimpleBeam): { v: Point[]; m: Point[]; maxV: number; maxM: Point } | null {
  const r = beamReactions(i);
  if (!r) return null;
  const { l, f, a, q } = i;
  const shear = (x: number, passed: boolean) => r.a - q * x - (passed ? f : 0);
  const moment = (x: number) => r.a * x - (q * x * x) / 2 - f * Math.max(0, x - a);
  // Une force posée sur un appui passe tout droit dedans : la poutre ne la voit pas.
  const jump: Point[] = a > 0 && a < l ? [[a, shear(a, false)], [a, shear(a, true)]] : [];
  const v: Point[] = [[0, shear(0, a === 0)], ...jump, [l, shear(l, a < l)]];
  // Le moment est extrême sous la force, ou là où l'effort tranchant s'annule.
  const zeros = q === 0 ? [] : [r.a / q, (r.a - f) / q].filter((x, k) => (k ? x > a && x < l : x > 0 && x < a));
  const xs = [...Array.from({ length: 41 }, (_, k) => (k * l) / 40), a, ...zeros].sort((s, t) => s - t);
  const m = xs.map((x): Point => [x, moment(x)]);
  const largest = (points: Point[]) => points.reduce((best, p) => (Math.abs(p[1]) > Math.abs(best[1]) + 1e-9 ? p : best));
  return { v, m, maxV: Math.abs(largest(v)[1]), maxM: largest(m) };
}

/** Le plan d'une session : deux blocs de 2 h 15 par chapitre, comme dans l'application. */
export function studyLoad(chapters: number, blocksPerDay: number): { hours: number; days: number } | null {
  if (!Number.isInteger(chapters) || chapters < 1 || chapters > 500 || ![1, 2, 3].includes(blocksPerDay)) return null;
  const blocks = chapters * 2;
  return { hours: blocks * 2.25, days: Math.ceil(blocks / blocksPerDay) };
}
