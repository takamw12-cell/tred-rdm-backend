import { useId, useState, type ReactNode } from "react";
import katex from "katex";
import { EXERCISES } from "@/data/seo/exercises";
import type { TopicLang } from "@/data/seo/routes";
import type { Block, TopicPack } from "@/data/seo/types";
import { type Beam, beamReactions, sectionForces, studyLoad, supports } from "@/lib/beam-reactions";
import { crossSection, SHAPES, type Shape } from "@/lib/cross-section";

/** Les outils des pages publiques : calculateurs, exercices et cartes à retourner. */

const FIELD = "mt-1 w-full rounded-xl border border-[#0F172A]/25 bg-white px-3 py-2.5 text-base text-[#0F172A] focus-visible:ring-4 focus-visible:ring-[#EAB308]/50 focus-visible:outline-none";
const RESULT = "mt-4 grid gap-2 rounded-xl bg-[#0F172A] p-4 text-white sm:grid-cols-2";
const FRAME = "rounded-2xl border-2 border-[#EAB308] bg-white p-4 sm:p-6";

/**
 * Sur un téléphone, une formule longue passe à la ligne au lieu de déborder :
 * d'abord avant « ⇒ » ou entre deux équations, sinon après un signe (KaTeX
 * « en ligne » le permet).
 */
export const tex = (source: string) => ({
  __html: `<p class="my-4 text-center">${source
    .split(/\\qquad|\\;(?=\\Rightarrow)/)
    .map((part) => `<span class="mx-2 inline-block">${katex.renderToString(String.raw`\displaystyle ${part}`, { throwOnError: false })}</span>`)
    .join(" ")}</p>`,
});
/** « 2,5 » et « 2.5 » : les deux écritures sont lues. Vide = non rempli. */
const num = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : Number.NaN);
const format = (n: number, lang: TopicLang, unit: string) => `${(Math.abs(n) < 5e-10 ? 0 : n).toLocaleString(lang, { maximumFractionDigits: 2 })}\u00a0${unit}`;

function Tool({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={FRAME}>
      <h3 id={id} className="font-display text-xl font-semibold">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Value({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span>
      {label} <strong className="text-[#FACC15]">{children}</strong>
    </span>
  );
}

const X0 = 60;
const WIDTH = 400;

/** La poutre, ses deux appuis et ses charges. */
function BeamFigure({ beam: { l, b, forces, q }, title }: { beam: Beam; title: string }) {
  const at = (x: number) => X0 + (x / l) * WIDTH;
  const top = Math.max(q[0], q[1]);
  const height = (k: number) => (top > 0 ? (30 * (q[0] + ((q[1] - q[0]) * k) / 8)) / top : 0);
  return (
    <svg viewBox="0 0 520 170" className="my-4 w-full">
      <title>{title}</title>
      <g stroke="#0F172A" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <rect x={X0} y="84" width={WIDTH} height="12" rx="2" fill="#FEF3C7" />
        {[0, b].map((x) => (
          <path key={x} d={`M${at(x)} 97l-14 24h28zM${at(x) - 18} 127h36`} />
        ))}
        {top > 0 && (
          <path stroke="#64748B" strokeWidth="1.8" d={`M${X0} ${82 - height(0)}L${X0 + WIDTH} ${82 - height(8)}` + Array.from({ length: 9 }, (_, k) => `M${X0 + (k * WIDTH) / 8} ${82 - height(k)}v${height(k)}`).join("")} />
        )}
        {forces.map(([f, x]) => f !== 0 && <path key={x} d={`M${at(x)} 18v60m-7-11l7 11 7-11`} stroke="#B45309" strokeWidth="3.5" />)}
      </g>
      <g fontSize="17" fontWeight="700" fill="#0F172A" textAnchor="middle">
        <text x={X0} y="154">A</text>
        <text x={at(b)} y="154">B</text>
        {forces.map(([f, x], k) => f !== 0 && <text key={x} x={at(x) + 18} y="28" fill="#B45309">{forces.length > 1 ? `F${"₁₂₃"[k]}` : "F"}</text>)}
        {top > 0 && <text x="484" y="60" fill="#475569">q</text>}
      </g>
    </svg>
  );
}

const BEAM_FIELDS = [
  ["l", "length", "m"],
  ["f", "force", "kN"],
  ["a", "position", "m"],
  ["q", "load", "kN/m"],
] as const;

/** Les quatre cases d'une poutre sur deux appuis, et sa figure. */
function useSimpleBeam(ui: TopicPack["ui"]["beam"], start: Record<"l" | "f" | "a" | "q", string>) {
  const [v, setV] = useState(start);
  const input = { l: num(v.l), f: num(v.f), a: num(v.a), q: num(v.q) };
  const reactions = beamReactions(input);
  const shown = reactions ? input : { l: 4, f: 0, a: 0, q: 0 };
  const form = (
    <>
      <BeamFigure title={ui.drawing} beam={{ l: shown.l, b: shown.l, forces: [[shown.f, shown.a]], q: [shown.q, shown.q] }} />
      <div className="grid gap-3 sm:grid-cols-2">
        {BEAM_FIELDS.map(([key, label, unit]) => (
          <label key={key} className="text-sm font-medium">
            {ui[label]} ({unit})
            <input inputMode="decimal" className={FIELD} value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
          </label>
        ))}
      </div>
    </>
  );
  return { input, reactions, form };
}

export function BeamCalculator({ ui, lang }: { ui: TopicPack["ui"]["beam"]; lang: TopicLang }) {
  const { reactions: r, form } = useSimpleBeam(ui, { l: "4", f: "6", a: "1", q: "0" });
  return (
    <Tool title={ui.title}>
      {form}
      <output className={RESULT} aria-live="polite">
        {r ? (
          <>
            <Value label={ui.reactionA}>{format(r.a, lang, "kN")}</Value>
            <Value label={ui.reactionB}>{format(r.b, lang, "kN")}</Value>
          </>
        ) : (
          <span className="sm:col-span-2">{ui.invalid}</span>
        )}
      </output>
    </Tool>
  );
}

/** Une courbe remplie le long de la poutre. `down` : les valeurs positives vont vers le bas. */
function Diagram({ title, points, l, down, color, labels }: { title: string; points: [number, number][]; l: number; down?: boolean; color: string; labels: { x: number; value: number; text: string }[] }) {
  const max = Math.max(1e-9, ...points.map(([, y]) => Math.abs(y)));
  const px = (x: number) => X0 + (x / l) * WIDTH;
  const py = (y: number) => 70 + ((down ? 1 : -1) * 42 * y) / max;
  return (
    <figure className="mt-4">
      <figcaption className="text-sm font-semibold">{title}</figcaption>
      <svg viewBox="0 0 520 140" className="w-full" aria-hidden>
        <path d={`M${px(0)} 70${points.map(([x, y]) => `L${px(x).toFixed(1)} ${py(y).toFixed(1)}`).join("")}L${px(l)} 70Z`} fill={color} fillOpacity="0.18" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
        <path d={`M${X0} 70h${WIDTH}`} stroke="#0F172A" strokeWidth="1.8" />
        <g fontSize="15" fontWeight="700" fill="#0F172A" textAnchor="middle">
          {labels.map(({ x, value, text }) => (
            <text key={`${x}${text}`} x={px(x)} y={py(value) + (py(value) >= 70 ? 18 : -8)}>
              {text}
            </text>
          ))}
        </g>
      </svg>
    </figure>
  );
}

export function SectionCalculator({ ui, lang }: { ui: TopicPack["ui"]; lang: TopicLang }) {
  const { input, reactions, form } = useSimpleBeam(ui.beam, { l: "4", f: "6", a: "1", q: "0" });
  const s = sectionForces(input);
  const short = (n: number) => (Math.abs(n) < 5e-10 ? 0 : n).toLocaleString(lang, { maximumFractionDigits: 2 });
  return (
    <Tool title={ui.section.title}>
      {form}
      {s && (
        <>
          <Diagram title={`${ui.section.shear} (kN)`} points={s.v} l={input.l} color="#B45309" labels={[s.v[0]!, s.v[s.v.length - 1]!].map(([x, value]) => ({ x, value, text: short(value) }))} />
          <Diagram title={`${ui.section.moment} (kNm)`} points={s.m} l={input.l} down={lang !== "en"} color="#1D4ED8" labels={[{ x: s.maxM[0], value: s.maxM[1], text: short(s.maxM[1]) }]} />
        </>
      )}
      <output className={RESULT} aria-live="polite">
        {s && reactions ? (
          <>
            <Value label={ui.beam.reactionA}>{format(reactions.a, lang, "kN")}</Value>
            <Value label={ui.beam.reactionB}>{format(reactions.b, lang, "kN")}</Value>
            <Value label={ui.section.maxShear}>{format(s.maxV, lang, "kN")}</Value>
            <Value label={ui.section.maxMoment}>
              {format(s.maxM[1], lang, "kNm")} {ui.section.at} {"x\u00a0=\u00a0"}{format(s.maxM[0], lang, "m")}
            </Value>
          </>
        ) : (
          <span className="sm:col-span-2">{ui.beam.invalid}</span>
        )}
      </output>
      <p className="mt-3 text-sm text-slate-600">{ui.section.hint}</p>
    </Tool>
  );
}

const OUTLINES: Record<Shape, string> = {
  rect: "M40 15h60v90H40z",
  circle: "M25 60a45 45 0 1 0 90 0a45 45 0 1 0-90 0",
  pipe: "M25 60a45 45 0 1 0 90 0a45 45 0 1 0-90 0M40 60a30 30 0 1 0 60 0a30 30 0 1 0-60 0",
  triangle: "M70 0L115 90H25z",
  ibeam: "M25 15h90v14H77v62h38v14H25V91h38V29H25z",
};

export function InertiaCalculator({ ui, lang }: { ui: TopicPack["ui"]["inertia"]; lang: TopicLang }) {
  const [shape, setShape] = useState<Shape>("rect");
  const [values, setValues] = useState<string[]>([...SHAPES.rect.start]);
  const r = crossSection(shape, values.map(num));
  return (
    <Tool title={ui.title}>
      <div className="mt-4 grid items-center gap-4 sm:grid-cols-[1fr_10rem]">
        <label className="text-sm font-medium">
          {ui.shape}
          <select
            className={FIELD}
            value={shape}
            onChange={(e) => {
              const next = e.target.value as Shape;
              setShape(next);
              setValues([...SHAPES[next].start]);
            }}
          >
            {(Object.keys(SHAPES) as Shape[]).map((key) => (
              <option key={key} value={key}>
                {ui.shapes[key]}
              </option>
            ))}
          </select>
        </label>
        <svg viewBox="0 0 140 120" className="mx-auto h-32" aria-hidden>
          <path d={OUTLINES[shape]} fill="#FEF3C7" fillRule="evenodd" stroke="#0F172A" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M4 60h132" stroke="#B45309" strokeWidth="2" strokeDasharray="10 4 2 4" />
        </svg>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {SHAPES[shape].fields.map((name, k) => (
          <label key={name} className="text-sm font-medium">
            {ui.dimensions[name]} {name} (mm)
            <input inputMode="decimal" className={FIELD} value={values[k] ?? ""} onChange={(e) => setValues(values.map((v, j) => (j === k ? e.target.value : v)))} />
          </label>
        ))}
      </div>
      <div className="mt-2 overflow-x-auto" dangerouslySetInnerHTML={tex(SHAPES[shape].tex)} />
      <output className={RESULT} aria-live="polite">
        {r ? (
          <>
            <Value label={ui.i}>{format(r.i / 1e4, lang, "cm⁴")}</Value>
            <Value label={ui.w}>{format(r.w / 1e3, lang, "cm³")}</Value>
            <Value label={ui.area}>{format(r.area / 100, lang, "cm²")}</Value>
          </>
        ) : (
          <span className="sm:col-span-2">{ui.invalid}</span>
        )}
      </output>
      <p className="mt-3 text-sm text-slate-600">{ui.hint}</p>
    </Tool>
  );
}

export function PlanCalculator({ ui, lang }: { ui: TopicPack["ui"]["plan"]; lang: TopicLang }) {
  const [chapters, setChapters] = useState("15");
  const [perDay, setPerDay] = useState(2);
  const load = studyLoad(num(chapters), perDay);
  return (
    <Tool title={ui.title}>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          {ui.chapters}
          <input inputMode="numeric" className={FIELD} value={chapters} onChange={(e) => setChapters(e.target.value)} />
        </label>
        <label className="text-sm font-medium">
          {ui.perDay}
          <select className={FIELD} value={perDay} onChange={(e) => setPerDay(Number(e.target.value))}>
            {ui.blocks.map((label, i) => (
              <option key={label} value={i + 1}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <output className="mt-4 block rounded-xl bg-[#0F172A] p-4 text-white" aria-live="polite">
        {load ? ui.result.replace("{h}", load.hours.toLocaleString(lang)).replace("{d}", String(load.days)) : "–"}
      </output>
      <p className="mt-3 text-sm text-slate-600">{ui.hint}</p>
    </Tool>
  );
}

/** L'étudiant cherche d'abord ; la solution reste dans la page, repliée. */
export function Exercise({ exercise: e, ui, drawing }: { exercise: Extract<Block, { exercise: unknown }>["exercise"]; ui: TopicPack["ui"]["exercise"]; drawing: string }) {
  const { beam, tex: equations } = EXERCISES[e.id] as { beam: Beam; tex: string[] };
  const [mine, setMine] = useState({ a: "", b: "" });
  const [verdict, setVerdict] = useState<string | null>(null);
  const check = () => {
    const a = num(mine.a);
    const b = num(mine.b);
    const right = supports(beam);
    // Les solutions sont entières : un centième d'écart couvre les arrondis.
    setVerdict(Number.isNaN(a) || Number.isNaN(b) ? ui.empty : Math.abs(a - right.a) < 0.01 && Math.abs(b - right.b) < 0.01 ? ui.right : ui.wrong);
  };
  return (
    <Tool title={e.title}>
      <p className="mt-2">{e.given}</p>
      <BeamFigure beam={beam} title={drawing} />
      <form
        className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(ev) => {
          ev.preventDefault();
          check();
        }}
      >
        {(["a", "b"] as const).map((key) => (
          <label key={key} className="text-sm font-medium">
            {ui[key]} (kN)
            <input
              // « text » et non « decimal » : le clavier décimal de l'iPhone n'a pas de signe moins.
              inputMode="text"
              className={FIELD}
              value={mine[key]}
              onChange={(ev) => {
                setMine({ ...mine, [key]: ev.target.value });
                setVerdict(null);
              }}
            />
          </label>
        ))}
        <button type="submit" className="rounded-xl bg-[#0F172A] px-5 py-3 text-base font-semibold text-white transition hover:bg-[#1E293B] focus-visible:ring-4 focus-visible:ring-[#EAB308]/50 focus-visible:outline-none">
          {ui.check}
        </button>
      </form>
      <output className="mt-2 block min-h-7 font-semibold">{verdict}</output>
      <details className="rounded-xl bg-[#FEF9E7] px-4 py-3">
        <summary className="cursor-pointer font-semibold">{ui.solution}</summary>
        {e.lines.map((line, k) => (
          <div key={line} className="mt-3">
            <p>{line}</p>
            {equations[k] && <div className="overflow-x-auto" dangerouslySetInnerHTML={tex(equations[k])} />}
          </div>
        ))}
        <p className="mt-3 font-semibold">{e.result}</p>
      </details>
    </Tool>
  );
}

export function CardDemo({ cards }: { cards: { q: string; a: string }[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {cards.map((c) => (
        <details key={c.q} className="group rounded-2xl border border-[#0F172A]/15 bg-white p-5 shadow-sm open:border-[#EAB308]">
          <summary className="cursor-pointer font-semibold marker:text-[#B45309]">{c.q}</summary>
          <p className="mt-3 border-t border-[#0F172A]/10 pt-3">{c.a}</p>
        </details>
      ))}
    </div>
  );
}
