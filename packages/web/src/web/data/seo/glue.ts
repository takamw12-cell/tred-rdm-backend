/**
 * Espaces insécables d'une page : une unité, un « ? » français ou le chiffre
 * après « = » ne se retrouve jamais seul au début d'une ligne sur un téléphone.
 * Les formules TeX n'écrivent pas ces espaces, elles ne changent pas.
 */
export function glue<T>(page: T): T {
  const text = JSON.stringify(page)
    .replace(/ ([?!:;»])/g, "\u00a0$1")
    .replace(/« /g, "«\u00a0")
    .replace(/(\d) (kNm|Nmm|kN|mm|cm|m|h)\b/g, "$1\u00a0$2")
    .replace(/([A-Za-z₁₂]) = (?=[−\d])/g, "$1\u00a0=\u00a0");
  return JSON.parse(text) as T;
}
