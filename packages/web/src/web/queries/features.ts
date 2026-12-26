import { useQuery } from "@tanstack/react-query";

/**
 * Fonctions optionnelles disponibles sur ce serveur (GET /api/config).
 *
 * Un bouton dont la clé manque côté serveur est masqué : l'étudiant ne voit
 * que ce qui marche. Tant que la réponse n'est pas arrivée, rien n'est
 * proposé ; si /api/config échoue, on montre tout et le serveur répond
 * proprement au clic (« momentan nicht verfügbar »).
 */
export interface Features {
  videoSearch: boolean;
  explainerVideo: boolean;
  /** Le moteur de dessin est installé sur le serveur : on propose le choix du style. */
  drawnVideo?: boolean;
  /** Vidéos conte : les langues que la voix gratuite sait dire. Vide ou absent : l'ancien format. */
  storyVoices?: string[];
  /** « Prüfe mein Verständnis » (mini-quiz, même clé IA). */
  quiz: boolean;
  /** Génération de Karteikarten par l'IA. */
  flashcards: boolean;
  /**
   * La file d'import tourne : un lot de fichiers part en un seul envoi.
   * Ce n'est pas un bouton à montrer ou cacher : dans le doute (config
   * illisible, ancien serveur), on dépose les fichiers un par un.
   */
  importQueue: boolean;
}

const NONE: Features = { videoSearch: false, explainerVideo: false, quiz: false, flashcards: false, importQueue: false };
const ALL: Features = { videoSearch: true, explainerVideo: true, quiz: true, flashcards: true, importQueue: false };

export function useFeatures(): Features {
  const q = useQuery({
    queryKey: ["api-config"],
    queryFn: async () => {
      const res = await fetch("/api/config");
      if (!res.ok) throw new Error(`config ${res.status}`);
      return (await res.json()) as { features?: Partial<Features> };
    },
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
  if (q.isError) return ALL;
  if (!q.data) return NONE;
  // Ancien serveur sans `features` : comportement d'avant, tout est affiché.
  return { ...ALL, ...q.data.features };
}
