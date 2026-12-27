/**
 * Pages publiques pré-rendues (scripts/prerender.mjs) et leurs métadonnées.
 *
 * Seules les pages accessibles SANS compte sont ici. /dashboard, /chat,
 * /exercises, /settings affichent l'écran de connexion à tout visiteur — un
 * robot n'y verrait que ce formulaire — et un pré-rendu connecté figerait
 * les données d'un compte dans un fichier public. Elles restent en SPA.
 *
 * `/` montre la landing à un visiteur sans session (le Dashboard sinon). Son
 * pré-rendu va dans dist/prerendered/index.html — PAS dans dist/index.html,
 * le repli de toutes les routes de l'app — et le serveur ne le sert qu'aux
 * requêtes sans cookie de session (robots, visiteurs) : un étudiant connecté
 * reçoit le shell vide, sans landing qui clignote avant son Dashboard.
 *
 * /landing affiche la même page : canonical vers `/`, hors du sitemap
 * (`sitemap: false`), pour que Google n'y voie pas un doublon.
 */
import { de } from "../src/web/data/seo/de.ts";
import { en } from "../src/web/data/seo/en.ts";
import { es } from "../src/web/data/seo/es.ts";
import { fr } from "../src/web/data/seo/fr.ts";
import { HOME_PATHS, TOPIC_IDS, TOPIC_LANGS, TOPICS } from "../src/web/data/seo/routes.ts";

export const SITE = (process.env.VITE_WEBSITE_URL || process.env.SITE_URL || "https://www.tred-tutor.de").replace(/\/+$/, "");

/** Titre (60 caractères : au-delà, Google coupe) et description de l'accueil, par langue. */
export const HOME_META = {
  de: ["TRED: KI-Tutor fürs Studium mit Tafel und Erklärvideos", "TRED erklärt dein eigenes Skript an einer interaktiven Tafel, rechnet mit Solvern statt zu raten und macht aus deiner Frage ein Erklärvideo. In der Beta kostenlos."],
  en: ["TRED: AI Tutor for University, With Board and Videos", "TRED explains your own lecture notes on an interactive whiteboard, computes with solvers instead of guessing and turns your question into a video. Free in beta."],
  fr: ["TRED : tuteur IA pour tes études, tableau et vidéos", "TRED t'explique ton propre cours sur un tableau interactif, calcule avec des solveurs au lieu de deviner et transforme ta question en vidéo. Gratuit en bêta."],
  es: ["TRED: tutor con IA para la universidad, con vídeos", "TRED te explica tus propios apuntes en una pizarra interactiva, calcula con solvers en vez de adivinar y convierte tu pregunta en un vídeo. Gratis en beta."],
  it: ["TRED: tutor IA per l'università, con lavagna e video", "TRED ti spiega i tuoi appunti su una lavagna interattiva, calcola con i solver invece di indovinare e trasforma la tua domanda in un video. Gratis in beta."],
  pt: ["TRED: tutor com IA para a universidade, com vídeos", "O TRED explica os teus apontamentos num quadro interativo, calcula com solvers em vez de adivinhar e transforma a tua pergunta num vídeo. Grátis na beta."],
  ru: ["TRED: ИИ-репетитор для учёбы в вузе, доска и видео", "TRED объясняет твой конспект на интерактивной доске, считает решателями, а не наугад, и превращает твой вопрос в видео. Бесплатно во время беты."],
  ar: ["TRED: مدرّس بالذكاء الاصطناعي للجامعة مع سبورة وفيديو", "يشرح لك TRED محاضراتك على سبورة تفاعلية، ويحسب ببرامج حساب دقيقة بدل التخمين، ويحوّل سؤالك إلى فيديو. مجاني خلال المرحلة التجريبية."],
  zh: ["TRED：面向大学学习的 AI 导师，白板讲解与视频", "TRED 在互动白板上讲解你自己的讲义，用确定性求解器计算而不是猜测，还能把你的问题变成一段讲解视频。支持十二种语言，测试期间免费使用，无需付款信息。"],
  hi: ["TRED: विश्वविद्यालय के लिए AI ट्यूटर, बोर्ड और वीडियो", "TRED आपके अपने नोट्स को इंटरैक्टिव बोर्ड पर समझाता है, अनुमान की जगह सॉल्वर से गणना करता है और आपके सवाल को वीडियो में बदलता है। बीटा में मुफ़्त।"],
  bn: ["TRED: বিশ্ববিদ্যালয়ের জন্য AI টিউটর, বোর্ড ও ভিডিও", "TRED তোমার নিজের নোট ইন্টার‍্যাকটিভ বোর্ডে বোঝায়, আন্দাজের বদলে সলভার দিয়ে হিসাব করে এবং তোমার প্রশ্নকে ভিডিও বানায়। বেটায় বিনামূল্যে।"],
  ja: ["TRED：大学の勉強のためのAIチューター、黒板と動画", "TREDはあなた自身の講義ノートを対話型の黒板で解説し、推測ではなくソルバーで計算し、質問を短い動画に変えます。12の言語に対応し、ベータ期間中は無料で、支払い情報は不要です。"],
};

/** Les versions d'une même page : [langue, adresse]. Chacune cite toutes les autres (hreflang). */
const HOMES = Object.entries(HOME_PATHS);
const PACKS = { de, en, fr, es };

const homeRoutes = HOMES.filter(([, path]) => path !== "/").map(([lang, path]) => ({
  path,
  lang,
  title: HOME_META[lang][0],
  description: HOME_META[lang][1],
  priority: "0.8",
  alternates: HOMES,
  kind: "home",
}));

const topicRoutes = TOPIC_IDS.flatMap((id) =>
  TOPIC_LANGS.map((lang) => ({
    path: TOPICS[id][lang].path,
    lang,
    title: PACKS[lang].topics[id].title,
    description: PACKS[lang].topics[id].description,
    priority: "0.9",
    alternates: TOPIC_LANGS.map((l) => [l, TOPICS[id][l].path]),
    kind: "topic",
    label: TOPICS[id][lang].label,
    home: HOME_PATHS[lang],
  })),
);

export const ROUTES = [
  {
    path: "/",
    lang: "de",
    alternates: HOMES,
    kind: "home",
    title: HOME_META.de[0],
    description: HOME_META.de[1],
    priority: "1.0",
  },
  {
    path: "/landing",
    lang: "de",
    title: HOME_META.de[0],
    description: HOME_META.de[1],
    priority: "1.0",
    canonical: "/",
    sitemap: false,
  },
  {
    path: "/security",
    lang: "de",
    title: "Sicherheit & Datenschutz — TRED",
    description:
      "Wie TRED deine Daten schützt: Hosting in der EU, verschlüsselte Übertragung, DSGVO-konforme Verarbeitung — und was wir ausdrücklich nicht versprechen.",
    priority: "0.6",
  },
  {
    path: "/datenschutz",
    lang: "de",
    title: "Datenschutzerklärung — TRED",
    description: "Datenschutzerklärung von TRED, dem KI-Tutor für das Ingenieurstudium: welche Daten wir verarbeiten, wozu, auf welcher Rechtsgrundlage und wie lange.",
    priority: "0.4",
  },
  {
    path: "/impressum",
    lang: "de",
    title: "Impressum — TRED",
    description: "Impressum und Anbieterkennzeichnung von TRED nach § 5 DDG.",
    priority: "0.3",
  },
  {
    path: "/agb",
    lang: "de",
    title: "Allgemeine Geschäftsbedingungen — TRED",
    description: "Allgemeine Geschäftsbedingungen von TRED: Leistungen, Tarife, Laufzeit, Kündigung und Haftung.",
    priority: "0.3",
  },
  {
    path: "/widerruf",
    lang: "de",
    title: "Widerrufsbelehrung — TRED",
    description: "Widerrufsbelehrung und Muster-Widerrufsformular für die Abonnements von TRED.",
    priority: "0.3",
  },
  ...homeRoutes,
  ...topicRoutes,
];

/** « /landing » → « landing » : nom du fichier dans dist/prerendered/. */
export const fileNameFor = (path) => (path === "/" ? "index" : path.replace(/^\/+|\/+$/g, ""));
