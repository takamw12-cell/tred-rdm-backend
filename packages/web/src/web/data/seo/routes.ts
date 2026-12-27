import type { Locale } from "@/i18n/types";

/**
 * Les adresses publiques, une par langue (27 déc. 2026).
 *
 * Google ne classe que des ADRESSES : une page qui change de langue par un
 * menu n'existe pour lui qu'en allemand. Chaque version a donc la sienne, et
 * toutes se citent entre elles (hreflang, scripts/prerender.mjs).
 *
 * Adresses « plates », sans dossier : le serveur sert déjà
 * dist/prerendered/<nom>.html pour /<nom>, il n'a pas besoin de changer.
 *
 * Module léger, sans React ni texte long : le routeur le charge pour tous.
 */
export const HOME_PATHS: Record<Locale, string> = {
  de: "/", en: "/en", fr: "/fr", es: "/es", it: "/it", pt: "/pt",
  ru: "/ru", ar: "/ar", zh: "/zh", hi: "/hi", bn: "/bn", ja: "/ja",
};

export const LANGUAGE_NAMES: Record<Locale, string> = {
  de: "Deutsch", en: "English", fr: "Français", es: "Español", it: "Italiano", pt: "Português",
  ru: "Русский", ar: "العربية", zh: "中文", hi: "हिन्दी", bn: "বাংলা", ja: "日本語",
};

/** Les langues dont l'application est entièrement traduite : elles seules ont les pages par sujet. */
export const TOPIC_LANGS = ["de", "en", "fr", "es"] as const;
export type TopicLang = (typeof TOPIC_LANGS)[number];
export const isTopicLang = (l: string): l is TopicLang => (TOPIC_LANGS as readonly string[]).includes(l);

export const TOPIC_IDS = ["studium", "ingenieur", "mechanik", "lagerkraefte", "aufgaben", "schnittgroessen", "traegheitsmoment", "karteikarten", "zusammenfassen", "video", "lernplan"] as const;
export type TopicId = (typeof TOPIC_IDS)[number];

/** Adresse et nom court (liens entre pages) de chaque sujet. Une adresse publiée ne change plus. */
export const TOPICS: Record<TopicId, Record<TopicLang, { path: string; label: string }>> = {
  studium: {
    de: { path: "/ki-tutor-studium", label: "KI-Tutor fürs Studium" },
    en: { path: "/ai-tutor-for-university", label: "AI tutor for university" },
    fr: { path: "/tuteur-ia-etudes-superieures", label: "Tuteur IA pour les études" },
    es: { path: "/tutor-ia-universidad", label: "Tutor con IA para la universidad" },
  },
  ingenieur: {
    de: { path: "/ki-tutor-ingenieurstudium", label: "KI-Tutor fürs Ingenieurstudium" },
    en: { path: "/ai-tutor-for-engineering-students", label: "AI tutor for engineering students" },
    fr: { path: "/tuteur-ia-ecole-ingenieur", label: "Tuteur IA pour élèves ingénieurs" },
    es: { path: "/tutor-ia-ingenieria", label: "Tutor con IA para ingeniería" },
  },
  mechanik: {
    de: { path: "/technische-mechanik-ki", label: "Technische Mechanik mit KI" },
    en: { path: "/engineering-mechanics-ai", label: "Engineering mechanics with AI" },
    fr: { path: "/mecanique-ia", label: "La mécanique avec l'IA" },
    es: { path: "/mecanica-tecnica-ia", label: "Mecánica técnica con IA" },
  },
  lagerkraefte: {
    de: { path: "/lagerkraefte-berechnen", label: "Lagerkräfte berechnen" },
    en: { path: "/support-reactions-calculator", label: "Calculating support reactions" },
    fr: { path: "/calculer-reactions-appui", label: "Calculer les réactions d'appui" },
    es: { path: "/calcular-reacciones-apoyo", label: "Calcular reacciones de apoyo" },
  },
  aufgaben: {
    de: { path: "/auflagerkraefte-aufgaben-mit-loesungen", label: "Auflagerkräfte: Aufgaben mit Lösungen" },
    en: { path: "/support-reactions-practice-problems", label: "Support reactions: practice problems" },
    fr: { path: "/exercices-corriges-reactions-appui", label: "Réactions d'appui : exercices corrigés" },
    es: { path: "/ejercicios-resueltos-reacciones-apoyo", label: "Reacciones de apoyo: ejercicios resueltos" },
  },
  schnittgroessen: {
    de: { path: "/schnittgroessen-rechner", label: "Schnittgrößen-Rechner" },
    en: { path: "/shear-force-bending-moment-calculator", label: "Shear force and bending moment calculator" },
    fr: { path: "/calculer-effort-tranchant-moment-flechissant", label: "Effort tranchant et moment fléchissant" },
    es: { path: "/calcular-cortante-momento-flector", label: "Esfuerzo cortante y momento flector" },
  },
  traegheitsmoment: {
    de: { path: "/flaechentraegheitsmoment-berechnen", label: "Flächenträgheitsmoment berechnen" },
    en: { path: "/second-moment-of-area-calculator", label: "Second moment of area calculator" },
    fr: { path: "/calculer-moment-quadratique", label: "Calculer un moment quadratique" },
    es: { path: "/calcular-momento-de-inercia", label: "Calcular el momento de inercia" },
  },
  karteikarten: {
    de: { path: "/karteikarten-aus-pdf-erstellen", label: "Karteikarten aus PDF erstellen" },
    en: { path: "/flashcards-from-pdf", label: "Flashcards from a PDF" },
    fr: { path: "/flashcards-depuis-pdf", label: "Flashcards depuis un PDF" },
    es: { path: "/tarjetas-de-estudio-desde-pdf", label: "Tarjetas de estudio desde un PDF" },
  },
  zusammenfassen: {
    de: { path: "/skript-zusammenfassen-ki", label: "Skript zusammenfassen mit KI" },
    en: { path: "/summarize-lecture-notes-ai", label: "Summarise lecture notes with AI" },
    fr: { path: "/resumer-cours-ia", label: "Résumer un cours avec l'IA" },
    es: { path: "/resumir-apuntes-ia", label: "Resumir apuntes con IA" },
  },
  video: {
    de: { path: "/erklaervideo-aus-skript", label: "Erklärvideo aus dem Skript" },
    en: { path: "/lecture-notes-to-video", label: "Lecture notes to explainer video" },
    fr: { path: "/video-explicative-depuis-cours", label: "Une vidéo à partir de ton cours" },
    es: { path: "/video-explicativo-desde-apuntes", label: "Un vídeo a partir de tus apuntes" },
  },
  lernplan: {
    de: { path: "/lernplan-klausurenphase", label: "Lernplan für die Klausurenphase" },
    en: { path: "/exam-study-plan", label: "Study plan for exam season" },
    fr: { path: "/planning-revision-examens", label: "Planning de révision" },
    es: { path: "/plan-de-estudio-examenes", label: "Plan de estudio para exámenes" },
  },
};
