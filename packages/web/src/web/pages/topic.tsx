import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { PaperNote } from "@/components/hoersaal";
import { LegalFooter } from "@/components/legal-footer";
import { Logo } from "@/components/logo";
import { PublicLinks } from "@/components/public-links";
import { BeamCalculator, CardDemo, Exercise, InertiaCalculator, PlanCalculator, SectionCalculator, tex } from "@/components/topic-tools";
import { glue } from "@/data/seo/glue";
import { HOME_PATHS, TOPIC_IDS, TOPICS, type TopicId, type TopicLang } from "@/data/seo/routes";
import type { Block, TopicPack } from "@/data/seo/types";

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
const SIGNUP = "/login?mode=signup&redirect=/dashboard";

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
  if ("exercise" in block) return <Exercise exercise={block.exercise} ui={pack.ui.exercise} drawing={pack.ui.beam.drawing} />;
  if ("cards" in block) return <CardDemo cards={block.cards} />;
  if (block.widget === "section") return <SectionCalculator ui={pack.ui} lang={lang} />;
  if (block.widget === "inertia") return <InertiaCalculator ui={pack.ui.inertia} lang={lang} />;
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
  const page = glue(pack.topics[id]);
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
          <h1 className="font-display text-4xl leading-[1.1] font-semibold tracking-tight text-balance hyphens-auto [overflow-wrap:anywhere] sm:text-5xl">{page.h1}</h1>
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
