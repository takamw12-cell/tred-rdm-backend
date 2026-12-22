import katex from 'katex'
import { useMemo } from 'react'

type Part = { type: 'text'; value: string } | { type: 'math'; value: string; display: boolean }

/** Découpe un texte en segments texte / formule ($…$ en ligne, $$…$$ en bloc). `\$` reste un dollar. */
export function splitMath(input: string): Part[] {
  const parts: Part[] = []
  const re = /\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$\n]+?)(?<!\\)\$/g
  let last = 0
  for (const m of input.matchAll(re)) {
    const idx = m.index ?? 0
    if (idx > last) parts.push({ type: 'text', value: input.slice(last, idx) })
    if (m[1] !== undefined) parts.push({ type: 'math', value: m[1], display: true })
    else parts.push({ type: 'math', value: m[2] ?? '', display: false })
    last = idx + m[0].length
  }
  if (last < input.length) parts.push({ type: 'text', value: input.slice(last) })
  return parts.map((p) => (p.type === 'text' ? { ...p, value: p.value.replace(/\\\$/g, '$') } : p))
}

/**
 * Rendu KaTeX d'une formule seule (sans délimiteurs). Une erreur de syntaxe s'affiche en rouge, sans planter.
 * HTML pour l'œil, MathML (masqué à l'écran par la feuille de style KaTeX) pour les lecteurs d'écran.
 */
export function Formula({ tex, display = true, className = '' }: { tex: string; display?: boolean; className?: string }) {
  const html = useMemo(
    () => katex.renderToString(tex, { throwOnError: false, displayMode: display, output: 'htmlAndMathml', strict: 'ignore' }),
    [tex, display],
  )
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
}

/** Texte avec formules intégrées. Les retours à la ligne sont conservés. */
export function MathText({ text, className = '' }: { text: string; className?: string }) {
  const parts = useMemo(() => splitMath(text), [text])
  return (
    <span className={`whitespace-pre-wrap ${className}`}>
      {parts.map((p, i) =>
        p.type === 'text' ? <span key={i}>{p.value}</span> : <Formula key={i} tex={p.value} display={p.display} />,
      )}
    </span>
  )
}
