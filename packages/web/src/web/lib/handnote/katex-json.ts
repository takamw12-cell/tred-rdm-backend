// Formules KaTeX dans une réponse JSON de Gemini. Dans du JSON, « \frac » écrit avec une seule barre oblique se lit
// comme un saut de page suivi de « rac » (de même \b, \t, \r, \n) : la formule serait abîmée sans erreur visible ;
// « \sigma » rend même tout le JSON illisible.
// Les fonctions Supabase (`gen-worker`, `ask-ai`) contiennent le même bloc, mot pour mot (vérifié par un test).

// début repairLatex
/** JSON où le modèle a écrit « \sigma » avec une seule barre : invalide en JSON, on double ces barres-là. */
function fixEscapes(raw: string): string {
  return raw.replace(/\\(["\\/bfnrt]|u[0-9a-fA-F]{4})|\\/g, (whole, valid?: string) => (valid ? whole : '\\\\'))
}

/** Remet les barres obliques perdues dans les formules ($…$) d'un texte lu en JSON. */
function repairLatex(value: string): string {
  return value
    .split('$')
    .map((part, i) =>
      i % 2 === 0
        ? part
        : part
            .replace(/\f/g, '\\f')
            // oxlint-disable-next-line no-control-regex -- caractères de contrôle retirés exprès (repris de 9/9)
            .replace(/\x08/g, '\\b')
            .replace(/\t/g, '\\t')
            .replace(/\r(?=[a-zA-Z])/g, '\\r')
            .replace(/\n(?=[a-zA-Z])/g, '\\n'),
    )
    .join('$')
}
// fin repairLatex

export { fixEscapes, repairLatex }
