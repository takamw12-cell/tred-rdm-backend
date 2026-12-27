import type { Dimension, Shape } from "@/lib/cross-section";
import type { ExerciseId } from "./exercises";
import type { TopicId } from "./routes";

/** Un morceau de page. Une chaîne = un paragraphe. */
export type Block =
  | string
  | { list: string[] }
  | { steps: string[] }
  | { tex: string }
  | { example: { title: string; given: string; lines: string[]; tex: string[]; result: string } }
  /** Un exercice à faire soi-même ; la poutre et les équations sont dans exercises.ts. */
  | { exercise: { id: ExerciseId; title: string; given: string; lines: string[]; result: string } }
  /** Des cartes à retourner. */
  | { cards: { q: string; a: string }[] }
  | { widget: "beam" | "story" | "plan" | "section" | "inertia" };

export interface Topic {
  /** <title> : 60 caractères au plus, sinon Google le coupe. */
  title: string;
  description: string;
  h1: string;
  lead: string;
  sections: { h2: string; blocks: Block[] }[];
  faq: { q: string; a: string }[];
}

export interface TopicPack {
  ui: {
    cta: string;
    note: string;
    faqTitle: string;
    moreTitle: string;
    closing: string;
    storyAlt: string;
    storyCaption: string;
    beam: { title: string; length: string; force: string; position: string; load: string; reactionA: string; reactionB: string; invalid: string; drawing: string };
    plan: { title: string; chapters: string; perDay: string; result: string; hint: string; blocks: [string, string, string] };
    section: { title: string; shear: string; moment: string; maxShear: string; maxMoment: string; at: string; hint: string };
    inertia: { title: string; shape: string; shapes: Record<Shape, string>; dimensions: Record<Dimension, string>; area: string; i: string; w: string; invalid: string; hint: string };
    exercise: { a: string; b: string; check: string; right: string; wrong: string; empty: string; solution: string };
  };
  topics: Record<TopicId, Topic>;
}

/** Les cinq pages « exercices et outils » (27 déc. 2026), dans <langue>-practice.ts. */
export type PracticeId = "aufgaben" | "schnittgroessen" | "traegheitsmoment" | "karteikarten" | "zusammenfassen";
export interface PracticePack {
  ui: Pick<TopicPack["ui"], "section" | "inertia" | "exercise">;
  topics: Record<PracticeId, Topic>;
}
