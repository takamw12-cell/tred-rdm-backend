/**
 * Garde à l'écran la page pré-rendue pendant que son texte arrive.
 *
 * Lu au chargement du module, donc AVANT que React ne vide #root : sans cela,
 * la page s'afficherait, disparaîtrait, puis reviendrait.
 */
const root = typeof document !== "undefined" ? document.getElementById("root") : null;
const held = root?.dataset.prerendered ? { path: root.dataset.prerendered, html: root.innerHTML } : null;

export function PrerenderedHold({ path }: { path: string }) {
  if (held?.path !== path) return <div className="min-h-screen bg-[#070B14]" />;
  // Notre propre HTML, écrit au build (scripts/prerender.mjs) : aucune donnée d'utilisateur.
  return <div dangerouslySetInnerHTML={{ __html: held.html }} />;
}
