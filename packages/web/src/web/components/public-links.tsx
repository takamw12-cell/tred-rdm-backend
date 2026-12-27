import { Link } from "wouter";
import { HOME_PATHS, isTopicLang, LANGUAGE_NAMES, TOPIC_IDS, TOPIC_LANGS, TOPICS, type TopicId } from "@/data/seo/routes";
import type { Locale } from "@/i18n/types";

const link = "text-slate-300 underline-offset-4 transition-colors hover:text-white hover:underline";

/**
 * De vrais liens <a> : c'est par eux que Google découvre les pages et leurs
 * versions. `topic` : les langues mènent au même sujet, sinon à l'accueil.
 */
export function PublicLinks({ lang, topic }: { lang: Locale; topic?: TopicId }) {
  const languages: [Locale, string][] = topic
    ? TOPIC_LANGS.map((l) => [l, TOPICS[topic][l].path])
    : (Object.entries(HOME_PATHS) as [Locale, string][]);
  return (
    <div className="mx-auto mb-6 max-w-5xl space-y-4 px-4 text-center text-sm">
      {isTopicLang(lang) && (
        <nav aria-label="TRED" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          {TOPIC_IDS.map((id) => (
            <Link key={id} to={TOPICS[id][lang].path} className={link}>
              {TOPICS[id][lang].label}
            </Link>
          ))}
        </nav>
      )}
      <nav aria-label="Sprachen / Languages" className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs">
        {languages.map(([l, path]) => (
          <a key={l} href={path} hrefLang={l} lang={l} aria-current={l === lang ? "page" : undefined} className={l === lang ? "font-semibold text-white" : link}>
            {LANGUAGE_NAMES[l]}
          </a>
        ))}
      </nav>
    </div>
  );
}
