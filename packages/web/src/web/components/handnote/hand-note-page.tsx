import { Fragment, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useT } from '@/i18n'
import type { HandNoteContent } from '@/lib/handnote/types'
import { labelParts, layoutMindMap, markTerms, type Paper } from '@/lib/handnote/handnote'
import { drawMindMap, drawSketch, type Scene, type SceneText } from '@/lib/handnote/sketch'
import { Formula, splitMath } from './math-text'
import './handnote.css'

/*
  Page de carnet d'une note manuscrite, reprise de l'app de révision 9/9 : papier selon la matière, écriture
  manuscrite, surligneur, cadres et ratures tracés à la main, croquis dessiné par le code.
  Texte de la note en allemand (contenu) ; mentions d'avertissement dans la langue de l'interface.
  TRED n'a pas (encore) de figures découpées dans le cours : la « figure scotchée » de 9/9 n'est pas reprise.
*/

const STEP_LABEL: Record<Paper, string> = { squared: 'Rechenweg', lined: 'Merkpunkte', dots: 'Vorgehen' }

const fmtDate = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Légende d'un dessin : indices et exposants décalés à la main (dy), compris par tous les navigateurs. */
function SceneLabel({ text }: { text: SceneText }) {
  // Décalage de chaque morceau par rapport au précédent, calculé d'avance (aucune variable modifiée au rendu).
  const targets = text.parts.map((part) => (part.pos === 'sub' ? text.size * 0.3 : part.pos === 'sup' ? -text.size * 0.42 : 0))
  return (
    <text x={text.x} y={text.y} fill={text.color} fontSize={text.size} textAnchor={text.anchor} fontWeight={text.weight}>
      {text.parts.map((part, i) => {
        const dy = Math.round(((targets[i] ?? 0) - (i > 0 ? (targets[i - 1] ?? 0) : 0)) * 10) / 10
        return (
          <tspan key={i} dy={dy === 0 ? undefined : dy} fontSize={part.pos === 'base' ? undefined : Math.round(text.size * 0.72 * 10) / 10}>
            {part.text}
          </tspan>
        )
      })}
    </text>
  )
}

/** Scène (chemins et textes calculés par sketch.ts) en SVG. Rien ne vient de l'IA sous forme de balises. */
export function SceneSvg({ scene, label }: { scene: Scene; label: string }) {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- un dessin SVG annoncé comme une image, avec son titre
    <svg viewBox={`${scene.x} ${scene.y} ${scene.width} ${scene.height}`} role="img" aria-label={label} data-scene>
      <title>{label}</title>
      {scene.paths.map((p, i) => (
        <path
          key={i}
          d={p.d}
          stroke={p.stroke}
          strokeWidth={p.strokeWidth}
          fill={p.fill}
          strokeDasharray={p.dash}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {scene.texts.map((t, i) => (
        <SceneLabel key={`t${i}`} text={t} />
      ))}
    </svg>
  )
}

/** Texte simple : « F_A » et « mm^2 » écrits en indice et en exposant, comme à la main. */
function Scripted({ text }: { text: string }) {
  return (
    <>
      {labelParts(text).map((part, i) =>
        part.pos === 'sub' ? <sub key={i}>{part.text}</sub> : part.pos === 'sup' ? <sup key={i}>{part.text}</sup> : <Fragment key={i}>{part.text}</Fragment>,
      )}
    </>
  )
}

/** Texte de la note : formules KaTeX, termes clés surlignés (hors formules), indices écrits à la main. */
function HandText({ text, terms = [] }: { text: string; terms?: string[] }) {
  const parts = useMemo(() => splitMath(text), [text])
  return (
    <>
      {parts.map((p, i) =>
        p.type === 'math' ? (
          <Formula key={i} tex={p.value} display={p.display} />
        ) : (
          markTerms(p.value, terms).map((m, j) =>
            m.mark ? (
              <mark key={`${i}-${j}`} className="hn-mark">
                <Scripted text={m.text} />
              </mark>
            ) : (
              <Fragment key={`${i}-${j}`}>
                <Scripted text={m.text} />
              </Fragment>
            ),
          )
        ),
      )}
    </>
  )
}

/** Dessin agrandissable au toucher (téléphone) : il défile alors à l'horizontale, comme les figures du cours. */
function Zoomable({ label, children }: { label: string; children: ReactNode }) {
  const { t } = useT()
  const [large, setLarge] = useState(false)
  return (
    <div className="hn-zoom">
      <button
        type="button"
        className="hn-zoom-btn"
        aria-pressed={large}
        aria-label={`${large ? t('handnote.zoomOut') : t('handnote.zoomIn')}: ${label}`}
        title={large ? t('handnote.zoomOut') : t('handnote.zoomIn')}
        onClick={() => setLarge((v) => !v)}
      >
        {children}
      </button>
    </div>
  )
}

const NARROW = '(max-width: 30rem)'

/** Petit écran (téléphone) : les légendes des croquis sont écrites plus grand. */
function useNarrow(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => undefined
      const query = window.matchMedia(NARROW)
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(NARROW).matches : false),
    () => false,
  )
}

export interface HandNotePageProps {
  content: HandNoteContent
  seed: number
  paper: Paper
  /** Code et nom de la matière, titre du chapitre (affichés en tête, au crayon). */
  subject?: string
  chapter?: string
  createdAt: string
}

export function HandNotePage({ content, seed, paper, subject, chapter, createdAt }: HandNotePageProps) {
  const { t } = useT()
  const narrow = useNarrow()
  const sketchScene = useMemo(
    () => (content.sketch ? drawSketch(content.sketch, seed, { labelScale: narrow ? 1.3 : 1 }) : null),
    [content.sketch, seed, narrow],
  )
  const mapScene = useMemo(() => (content.map ? drawMindMap(layoutMindMap(content.map), seed + 1) : null), [content.map, seed])
  const date = Number.isNaN(Date.parse(createdAt)) ? '' : fmtDate.format(new Date(createdAt))

  return (
    <article lang="de" className={`hn-page hn-paper-${paper}`} aria-label={`${t('handnote.title')}: ${content.title}`}>
      <header>
        <p className="hn-meta">
          {subject ? <span>{subject}</span> : null}
          {chapter ? <span>{chapter}</span> : null}
          {date ? <span className="ml-auto">{date}</span> : null}
        </p>
        <h2 className="hn-title">
          <HandText text={content.title} />
        </h2>
      </header>

      {content.idea ? (
        <section className="hn-block">
          <h3 className="hn-label">Kernidee</h3>
          <p>
            <HandText text={content.idea} terms={content.highlights} />
          </p>
        </section>
      ) : null}

      {content.formulas.length > 0 ? (
        <section className="hn-block">
          <h3 className="hn-label">{content.formulas.length > 1 ? 'Formeln' : 'Formel'}</h3>
          <ul className="hn-formulas">
            {content.formulas.map((f, i) => (
              <li key={i} className="hn-formula">
                <span className="hn-box">
                  <Formula tex={f.tex} display={false} />
                </span>
                {f.legend ? (
                  <span className="hn-legend">
                    <HandText text={f.legend} />
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {content.sketch && sketchScene ? (
        <figure className="hn-figure hn-block">
          <h3 className="hn-label">Skizze</h3>
          <Zoomable label={content.sketch.caption || 'Skizze'}>
            <SceneSvg scene={sketchScene} label={content.sketch.caption || 'Skizze'} />
          </Zoomable>
          {content.sketch.caption ? (
            <figcaption className="hn-caption">
              <HandText text={content.sketch.caption} />
            </figcaption>
          ) : null}
          <p className="hn-flag">
            <span className="hn-zoom-hint">{t('handnote.zoomHint')}</span>
            {t('handnote.sketchFlag')}
          </p>
        </figure>
      ) : null}

      {content.map && mapScene ? (
        <figure className="hn-figure hn-block">
          <h3 className="hn-label">Mindmap</h3>
          <Zoomable label={`Mindmap : ${content.map.center}`}>
            <SceneSvg scene={mapScene} label={`Mindmap : ${content.map.center}`} />
          </Zoomable>
          <p className="hn-flag">{t('handnote.mapFlag')}</p>
        </figure>
      ) : null}

      {content.steps.length > 0 ? (
        <section className="hn-block">
          <h3 className="hn-label">{STEP_LABEL[paper]}</h3>
          <ol className="hn-steps">
            {content.steps.map((step, i) => (
              <li key={i}>
                <span aria-hidden className="hn-num hn-box">
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <HandText text={step} terms={content.highlights} />
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {content.trap ? (
        <section className="hn-block">
          <h3 className="hn-label">Achtung, Falle</h3>
          <p className="hn-wrong">
            <span aria-hidden>✗ </span>
            <s>
              <span className="sr-only">{t('handnote.wrong')} </span>
              <HandText text={content.trap.wrong} />
            </s>
          </p>
          <p className="hn-right">
            <span aria-hidden>→ </span>
            <span className="sr-only">{t('handnote.right')} </span>
            <HandText text={content.trap.right} />
          </p>
        </section>
      ) : null}

      {content.tip ? (
        <section className="hn-block hn-tip">
          <h3 className="hn-label">Merkhilfe</h3>
          <p>
            <HandText text={content.tip} />
          </p>
        </section>
      ) : null}

      {content.check ? (
        <section className="hn-check hn-box">
          <h3 className="hn-label">Selbstcheck</h3>
          <p>
            <HandText text={content.check} />
          </p>
        </section>
      ) : null}

      <p className="hn-flag mt-6">{t('handnote.noteFlag')}</p>
    </article>
  )
}
