/**
 * Poutre sur deux appuis (A à gauche, B à droite) : une force F à la distance
 * `a` de A, et une charge répartie q sur toute la longueur. Équilibre des
 * moments autour de A, puis somme des forces verticales.
 */
export function beamReactions(i: { l: number; f: number; a: number; q: number }): { a: number; b: number } | null {
  if (![i.l, i.f, i.a, i.q].every(Number.isFinite) || i.l <= 0 || i.a < 0 || i.a > i.l) return null;
  const b = (i.f * i.a + (i.q * i.l * i.l) / 2) / i.l;
  return { a: i.f + i.q * i.l - b, b };
}

/** Le plan d'une session : deux blocs de 2 h 15 par chapitre, comme dans l'application. */
export function studyLoad(chapters: number, blocksPerDay: number): { hours: number; days: number } | null {
  if (!Number.isInteger(chapters) || chapters < 1 || chapters > 500 || ![1, 2, 3].includes(blocksPerDay)) return null;
  const blocks = chapters * 2;
  return { hours: blocks * 2.25, days: Math.ceil(blocks / blocksPerDay) };
}
