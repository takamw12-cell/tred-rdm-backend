/** Aire, moment quadratique et module de flexion autour de l'axe horizontal du centre de gravité (en mm). */
export const SHAPES = {
  rect: { fields: ["b", "h"], start: ["40", "60"], tex: String.raw`I=\frac{b\,h^3}{12}\qquad W=\frac{b\,h^2}{6}` },
  circle: { fields: ["d"], start: ["40"], tex: String.raw`I=\frac{\pi\,d^4}{64}\qquad W=\frac{\pi\,d^3}{32}` },
  pipe: { fields: ["D", "d"], start: ["40", "30"], tex: String.raw`I=\frac{\pi\,(D^4-d^4)}{64}\qquad W=\frac{2\,I}{D}` },
  triangle: { fields: ["b", "h"], start: ["40", "60"], tex: String.raw`I=\frac{b\,h^3}{36}\qquad W=\frac{b\,h^2}{24}` },
  ibeam: { fields: ["B", "H", "s", "t"], start: ["100", "200", "6", "9"], tex: String.raw`I=\frac{B\,H^3-(B-s)\,(H-2t)^3}{12}\qquad W=\frac{2\,I}{H}` },
} as const;
export type Shape = keyof typeof SHAPES;
export type Dimension = (typeof SHAPES)[Shape]["fields"][number];

export function crossSection(shape: Shape, values: number[]): { area: number; i: number; w: number } | null {
  if (values.length !== SHAPES[shape].fields.length || !values.every((v) => Number.isFinite(v) && v > 0)) return null;
  const [p, q = 0, s = 0, t = 0] = values as [number, ...number[]];
  const symmetric = (area: number, i: number, height: number) => ({ area, i, w: (2 * i) / height });
  switch (shape) {
    case "rect":
      return symmetric(p * q, (p * q ** 3) / 12, q);
    case "circle":
      return symmetric((Math.PI * p ** 2) / 4, (Math.PI * p ** 4) / 64, p);
    case "pipe":
      return q < p ? symmetric((Math.PI * (p ** 2 - q ** 2)) / 4, (Math.PI * (p ** 4 - q ** 4)) / 64, p) : null;
    case "triangle":
      // La pointe est à 2h/3 du centre de gravité : c'est elle qui décide.
      return { area: (p * q) / 2, i: (p * q ** 3) / 36, w: (p * q ** 2) / 24 };
    case "ibeam":
      return s < p && 2 * t < q ? symmetric(p * q - (p - s) * (q - 2 * t), (p * q ** 3 - (p - s) * (q - 2 * t) ** 3) / 12, q) : null;
  }
}
