import { useId, useState } from "react";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import katex from "katex";
import { PaperNote } from "@/components/hoersaal";
import { LegalFooter } from "@/components/legal-footer";
import { Logo } from "@/components/logo";
import { PublicLinks } from "@/components/public-links";
import { HOME_PATHS, TOPIC_IDS, TOPICS, type TopicId, type TopicLang } from "@/data/seo/routes";
import type { Block, TopicPack } from "@/data/seo/types";
import { beamReactions, studyLoad } from "@/lib/beam-reactions";

/**
 * Une page publique par sujet : la salle sombre de l'accueil, puis une grande
 * feuille crème pour lire. Les textes sont dans data/seo/<langue>.ts.
 *
 * Mêmes règles que l'accueil : aucun prix, aucun témoignage, aucune
 * comparaison avec un autre assistant, aucune promesse absolue
 * (tests/public-pages.test.ts).
 */

const cta =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#EAB308] font-semibold text-[#0F172A] transition hover:bg-[#FACC15] focus-visible:ring-4 focus-visible:ring-[#EAB308]/40 focus-visible:outline-none";
const field = "mt-1 w-full rounded-xl border border-[#0F172A]/25 bg-white px-3 py-2.5 text-base text-[#0F172A] focus-visible:ring-4 focus-visible:ring-[#EAB308]/50 focus-visible:outline-none";
const SIGNUP = "/login?mode=signup&redirect=/dashboard";

const tex = (source: string) => ({ __html: katex.renderToString(source, { displayMode: true, throwOnError: false }) });
/** « 2,5 » et « 2.5 » : les deux écritures sont lues. Vide = non rempli. */
const num = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : Number.NaN);

function BeamCalculator({ ui, lang }: { ui: TopicPack["ui"]["beam"]; lang: TopicLang }) {
  const id = useId();
  const [v, setV] = useState({ l: "4", f: "6", a: "1", q: "0" });
  const l = num(v.l);
  const a = num(v.a);
  const f = num(v.f);
  const q = num(v.q);
  const r = beamReactions({ l, f, a, q });
  const show = (n: number) => `${n.toLocaleString(lang, { maximumFractionDigits: 2 })} kN`;
  const x = r ? 60 + (a / l) * 400 : 160;
  const fields = [
    ["l", ui.length, "m"],
    ["f", ui.force, "kN"],
    ["a", ui.position, "m"],
    ["q", ui.load, "kN/m"],
  ] as const;
  return (
    <section aria-labelledby={`${id}t`} className="rounded-2xl border-2 border-[#EAB308] bg-white p-4 sm:p-6">
      <h3 id={`${id}t`} className="font-display text-xl font-semibold">
        {ui.title}
      </h3>
      <svg viewBox="0 0 520 170" className="my-4 w-full">
        <title>{ui.drawing}</title>
        <g stroke="#0F172A" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="60" y="84" width="400" height="12" rx="2" fill="#FEF3C7" />
          <path d="M60 97l-14 24h28zM460 97l-14 24h28zM442 127h36M42 127h36" />
          {q > 0 && <path d="M60 54h400M60 54v26M160 54v26M260 54v26M360 54v26M460 54v26" stroke="#64748B" strokeWidth="1.8" />}
          {f !== 0 && <path d={`M${x} 18v60m-7-11l7 11 7-11`} stroke="#B45309" strokeWidth="3.5" />}
        </g>
        <g fontSize="17" fontWeight="700" fill="#0F172A" textAnchor="middle">
          <text x="60" y="154">A</text>
          <text x="460" y="154">B</text>
          {f !== 0 && <text x={x + 16} y="30" fill="#B45309">F</text>}
          {q > 0 && <text x="484" y="60" fill="#475569">q</text>}
        </g>
      </svg>
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(([key, label, unit]) => (
          <label key={key} className="text-sm font-medium">
            {label} ({unit})
            <input inputMode="decimal" className={field} value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
          </label>
        ))}
      </div>
      <output className="mt-4 grid gap-2 rounded-xl bg-[#0F172A] p-4 text-white sm:grid-cols-2" aria-live="polite">
        {r ? (
          <>
            <span>
              {ui.reactionA} <strong className="text-[#FACC15]">{show(r.a)}</strong>
            </span>
            <span>
              {ui.reactionB} <strong className="text-[#FACC15]">{show(r.b)}</strong>
            </span>
          </>
        ) : (
          <span className="sm:col-span-2">{ui.invalid}</span>
        )}
      </output>
    </section>
  );
}

function PlanCalculator({ ui, lang }: { ui: TopicPack["ui"]["plan"]; lang: TopicLang }) {
  const id = useId();
  const [chapters, setChapters] = useState("15");
  const [perDay, setPerDay] = useState(2);
  const load = studyLoad(num(chapters), perDay);
  return (
    <section aria-labelledby={`${id}t`} className="rounded-2xl border-2 border-[#EAB308] bg-white p-4 sm:p-6">
      <h3 id={`${id}t`} className="font-display text-xl font-semibold">
        {ui.title}
      </h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          {ui.chapters}
          <input inputMode="numeric" className={field} value={chapters} onChange={(e) => setChapters(e.target.value)} />
        </label>
        <label className="text-sm font-medium">
          {ui.perDay}
          <select className={field} value={perDay} onChange={(e) => setPerDay(Number(e.target.value))}>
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
    </section>
  );
}

function BlockView({ block, pack, lang }: { block: Block; pack: TopicPack; lang: TopicLang }) {
  if (typeof block === "string") return <p>{block}</p>;
  if ("list" in block)
    return (
      <ul className="list-disc space-y-2 ps-6 marker:text-[#B45309]">
        {block.list.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    );
  if ("steps" in block)
    return (
      <ol className="list-decimal space-y-2 ps-6 marker:font-bold marker:text-[#B45309]">
        {block.steps.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
    );
  if ("tex" in block) return <div className="overflow-x-auto" dangerouslySetInnerHTML={tex(block.tex)} />;
  if ("example" in block) {
    const e = block.example;
    return (
      <div className="py-3">
        <PaperNote title={e.title} highlight tilt={-0.3}>
          <p className="font-semibold">{e.given}</p>
          {e.lines.map((line, i) => (
            <div key={line} className="mt-3">
              <p>{line}</p>
              {e.tex[i] && <div className="overflow-x-auto" dangerouslySetInnerHTML={tex(e.tex[i])} />}
            </div>
          ))}
          <p className="mt-3 border-t border-[#0F172A]/15 pt-3 font-semibold">{e.result}</p>
        </PaperNote>
      </div>
    );
  }
  if (block.widget === "beam") return <BeamCalculator ui={pack.ui.beam} lang={lang} />;
  if (block.widget === "plan") return <PlanCalculator ui={pack.ui.plan} lang={lang} />;
  return (
    <figure>
      <img src="/images/story-video-v1.webp" alt={pack.ui.storyAlt} width={1060} height={712} loading="lazy" className="w-full rounded-2xl border border-[#0F172A]/15" />
      <figcaption className="mt-2 text-sm text-slate-600">{pack.ui.storyCaption}</figcaption>
    </figure>
  );
}

export function TopicPage({ id, lang, pack }: { id: TopicId; lang: TopicLang; pack: TopicPack }) {
  const page = pack.topics[id];
  const { ui } = pack;
  return (
    <div className="relative min-h-screen bg-[#070B14] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[36rem] bg-[radial-gradient(ellipse_60%_70%_at_50%_0%,rgb(234_179_8/0.18),transparent_70%)]" />
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070B14]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to={HOME_PATHS[lang]} aria-label="TRED">
            <Logo markClassName="h-8 text-white" className="text-white" />
          </Link>
          <Link to={SIGNUP} className={`${cta} px-4 py-2 text-sm`}>
            {ui.cta}
          </Link>
        </div>
      </header>

      <main className="relative">
        <section className="mx-auto max-w-3xl px-4 pt-12 pb-12 sm:px-6 sm:pt-16">
          <h1 className="font-display text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">{page.h1}</h1>
          <p className="mt-5 text-lg leading-relaxed text-slate-200 sm:text-xl">{page.lead}</p>
          <Link to={SIGNUP} className={`${cta} mt-7 w-full px-7 py-4 text-base sm:w-auto`}>
            {ui.cta}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <p className="mt-3 text-sm text-slate-300">{ui.note}</p>
        </section>

        <article className="mx-auto max-w-4xl bg-[#FDFBF7] px-4 py-10 text-[#0F172A] sm:rounded-3xl sm:px-12 sm:py-14">
          <div className="mx-auto max-w-2xl space-y-12 text-lg leading-relaxed">
            {page.sections.map((s) => (
              <section key={s.h2} className="space-y-4">
                <h2 className="font-display text-2xl leading-tight font-semibold sm:text-3xl">{s.h2}</h2>
                {s.blocks.map((b, i) => (
                  <BlockView key={i} block={b} pack={pack} lang={lang} />
                ))}
              </section>
            ))}
            <section className="space-y-6">
              <h2 className="font-display text-2xl leading-tight font-semibold sm:text-3xl">{ui.faqTitle}</h2>
              {page.faq.map(({ q, a }) => (
                <div key={q}>
                  <h3 className="font-semibold">{q}</h3>
                  <p className="mt-1">{a}</p>
                </div>
              ))}
            </section>
          </div>
        </article>

        <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <div className="text-center">
            <p className="font-display mx-auto max-w-2xl text-2xl font-semibold text-balance sm:text-3xl">{ui.closing}</p>
            <Link to={SIGNUP} className={`${cta} mt-6 px-7 py-4 text-base`}>
              {ui.cta}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <h2 className="mt-14 mb-4 text-center font-semibold text-slate-300">{ui.moreTitle}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {TOPIC_IDS.filter((x) => x !== id).map((x) => (
              <li key={x}>
                <Link to={TOPICS[x][lang].path} className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/[0.06] px-5 py-4 font-medium transition-colors hover:border-[#EAB308]/60">
                  {TOPICS[x][lang].label}
                  <ArrowRight className="size-4 shrink-0 text-[#EAB308]" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="relative border-t border-white/10 py-8">
        <PublicLinks lang={lang} topic={id} />
        <LegalFooter className="text-slate-400" />
      </footer>
    </div>
  );
}
