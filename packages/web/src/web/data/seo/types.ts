import type { TopicId } from "./routes";

/** Un morceau de page. Une chaîne = un paragraphe. */
export type Block =
  | string
  | { list: string[] }
  | { steps: string[] }
  | { tex: string }
  | { example: { title: string; given: string; lines: string[]; tex: string[]; result: string } }
  | { widget: "beam" | "story" | "plan" };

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
  };
  topics: Record<TopicId, Topic>;
}
