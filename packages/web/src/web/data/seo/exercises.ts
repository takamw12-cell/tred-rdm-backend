import type { Beam } from "@/lib/beam-reactions";

/**
 * Les exercices de la page « réactions d'appui » : la poutre et les équations,
 * communes à toutes les langues. L'énoncé est dans les fichiers de langue.
 * tests/public-pages.test.ts recalcule chaque résultat.
 */
const kN = String.raw`\,\mathrm{kN}`;
const m = String.raw`\,\mathrm{m}`;
const so = String.raw`\;\Rightarrow\;`;

export const EXERCISES = {
  force: {
    beam: { l: 5, b: 5, forces: [[10, 2]], q: [0, 0] },
    tex: [`B\\cdot 5${m}-10${kN}\\cdot 2${m}=0${so}B=4${kN}`, `A=10${kN}-4${kN}=6${kN}`],
  },
  mixed: {
    beam: { l: 6, b: 6, forces: [[6, 2]], q: [3, 3] },
    tex: [`R=3\\,\\tfrac{\\mathrm{kN}}{\\mathrm{m}}\\cdot 6${m}=18${kN}`, `B\\cdot 6${m}-6${kN}\\cdot 2${m}-18${kN}\\cdot 3${m}=0${so}B=11${kN}`, `A=6${kN}+18${kN}-11${kN}=13${kN}`],
  },
  two: {
    beam: { l: 4, b: 4, forces: [[4, 1], [8, 3]], q: [0, 0] },
    tex: [`B\\cdot 4${m}-4${kN}\\cdot 1${m}-8${kN}\\cdot 3${m}=0${so}B=7${kN}`, `A=12${kN}-7${kN}=5${kN}`],
  },
  triangle: {
    beam: { l: 6, b: 6, forces: [], q: [0, 4] },
    tex: [`R=\\tfrac{1}{2}\\cdot 4\\,\\tfrac{\\mathrm{kN}}{\\mathrm{m}}\\cdot 6${m}=12${kN}`, `B\\cdot 6${m}-12${kN}\\cdot 4${m}=0${so}B=8${kN}`, `A=12${kN}-8${kN}=4${kN}`],
  },
  overhang: {
    beam: { l: 6, b: 4, forces: [[6, 6]], q: [0, 0] },
    tex: [`B\\cdot 4${m}-6${kN}\\cdot 6${m}=0${so}B=9${kN}`, `A=6${kN}-9${kN}=-3${kN}`],
  },
} satisfies Record<string, { beam: Beam; tex: string[] }>;
export type ExerciseId = keyof typeof EXERCISES;
