/**
 * « Aujourd'hui » : UNE chose à faire (pur, testé dans tests/today.test.ts).
 *
 * L'ordre est la règle : sans cours, rien d'autre n'a de sens ; un bloc du
 * programme passe avant les cartes ; sans programme, les cartes d'abord (cinq
 * minutes), puis l'invitation à faire son programme.
 */
export type NextStep = "upload" | "block" | "cards" | "plan" | "done";

/** Une séance de cartes (pages/flashcards.tsx) : assez court pour commencer. */
export const CARDS_PER_SESSION = 20;

export function nextStep(s: { docs: number; hasPlan: boolean; blocksLeft: number; cardsDue: number }): NextStep {
  if (s.docs === 0 && s.cardsDue === 0 && s.blocksLeft === 0) return "upload";
  if (s.blocksLeft > 0) return "block";
  if (s.cardsDue > 0) return "cards";
  if (!s.hasPlan) return "plan";
  return "done";
}
