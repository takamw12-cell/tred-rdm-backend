import { Suspense, useEffect, useLayoutEffect } from "react";
import { Route, useLocation } from "wouter";
import { PrerenderedHold } from "@/components/prerendered-hold";
import { HOME_PATHS, TOPIC_IDS, TOPIC_LANGS, TOPICS, type TopicLang } from "@/data/seo/routes";
import type { TopicPack } from "@/data/seo/types";
import { loadLocale } from "@/i18n";
import type { Locale } from "@/i18n/types";
import { safeLazy } from "@/lib/lazy-import";
import { useLocaleStore } from "@/stores/locale";

/** L'adresse décide de la langue : /fr est en français, quel que soit le dernier choix. */
function usePageLocale(lang: Locale) {
  useLayoutEffect(() => {
    // setState et non setLocale : une visite ne réécrit pas le réglage du compte.
    if (useLocaleStore.getState().locale !== lang) useLocaleStore.setState({ locale: lang });
    try {
      if (!localStorage.getItem("tred.locale")) localStorage.setItem("tred.locale", lang);
    } catch {
      /* navigation privée */
    }
  }, [lang]);
}

function homeIn(lang: Locale) {
  return safeLazy(async () => {
    const [{ default: LandingPage }] = await Promise.all([import("./landing"), loadLocale(lang)]);
    return {
      default: function LocalizedHome() {
        const [, navigate] = useLocation();
        usePageLocale(lang);
        // Le menu des langues change d'adresse, pas seulement de texte.
        useEffect(() => useLocaleStore.subscribe((s) => s.locale !== lang && navigate(HOME_PATHS[s.locale])), [navigate]);
        return <LandingPage />;
      },
    };
  });
}

const PACKS: Record<TopicLang, () => Promise<TopicPack>> = {
  de: () => import("@/data/seo/de").then((m) => m.de),
  en: () => import("@/data/seo/en").then((m) => m.en),
  fr: () => import("@/data/seo/fr").then((m) => m.fr),
  es: () => import("@/data/seo/es").then((m) => m.es),
};

function topicsIn(lang: TopicLang) {
  return safeLazy(async () => {
    const [{ TopicPage }, pack] = await Promise.all([import("./topic"), PACKS[lang](), loadLocale(lang)]);
    return {
      default: function LocalizedTopic({ id }: { id: (typeof TOPIC_IDS)[number] }) {
        usePageLocale(lang);
        return <TopicPage id={id} lang={lang} pack={pack} />;
      },
    };
  });
}

const homes = (Object.entries(HOME_PATHS) as [Locale, string][])
  .filter(([, path]) => path !== "/")
  .map(([lang, path]) => ({ path, Page: homeIn(lang) }));
const topics = TOPIC_LANGS.map((lang) => ({ lang, Page: topicsIn(lang) }));

/** À poser dans le <Switch> de app.tsx, avant <Gate /> : lisible sans compte. */
export const publicRoutes = [
  ...homes.map(({ path, Page }) => (
    <Route key={path} path={path}>
      <Suspense fallback={<PrerenderedHold path={path} />}>
        <Page />
      </Suspense>
    </Route>
  )),
  ...topics.flatMap(({ lang, Page }) =>
    TOPIC_IDS.map((id) => {
      const { path } = TOPICS[id][lang];
      return (
        <Route key={path} path={path}>
          <Suspense fallback={<PrerenderedHold path={path} />}>
            <Page id={id} />
          </Suspense>
        </Route>
      );
    }),
  ),
];
