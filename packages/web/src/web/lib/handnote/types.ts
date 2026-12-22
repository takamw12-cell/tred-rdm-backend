// Types des notes manuscrites, repris de l'app de révision 9/9 (src/types.ts) le 22 déc. 2026.
// TRED n'a pas de fiches Feynman : FeynmanNote et Flashcard sont gardés tels quels pour que le code et les tests
// repris restent identiques à ceux de 9/9 ; TRED n'envoie que des cartes (`cardMaterial`).

/** Profil d'apprentissage de la matière : il choisit le papier et la consigne donnée à l'IA. */
export type LearningProfile = 'calcul' | 'memoire' | 'spatial'

export interface Flashcard {
  id: string
  subjectId: string
  chapterId: string | null
  /** Recto (allemand ; LaTeX entre $…$ ou $$…$$). */
  front: string
  /** Verso. */
  back: string
  fsrs: Record<string, unknown>
  /** Échéance copiée depuis fsrs.dueAt pour l'index Dexie (ISO). */
  due: string
  createdAt: string
  suspended: boolean
  /** Figure découpée dans la page du cours (table `images`), montrée avec la réponse. Absente : pas de figure. */
  imageId?: string | null
}

export interface FeynmanNote {
  id: string
  subjectId: string
  chapterId: string | null
  /** Concept, en allemand (ex. « Biegespannung »). */
  title: string
  /** À quoi ça sert, dans quel contexte on l'utilise (« Wofür? »). */
  purpose: string
  /** Formule en LaTeX. */
  formula: string
  /** Signification de chaque symbole, une ligne par symbole : « σ_b — Biegespannung in N/mm² ». */
  symbols: string
  /** Comment la formule se construit / d'où elle vient. */
  derivation: string
  /** Mon explication avec mes mots, comme à un élève de 12 ans. */
  explanation: string
  /** Une analogie du quotidien. */
  analogy: string
  /** Rechenweg : résolution pas à pas d'un exemple, une étape par ligne. */
  steps: string
  /** Les trous repérés en expliquant (ce que je n'ai pas su dire). */
  gaps: string
  /** Identifiants des images (schémas, photos de croquis) dans la table `images`. */
  imageIds: string[]
  createdAt: string
  updatedAt: string
}

// ---------------------------------------------------------------------------
// Notes manuscrites (demande du propriétaire, 13 déc. 2026) : une page de carnet générée par l'IA pour une fiche ou
// une carte. L'IA décrit le croquis avec des éléments simples ; le code le dessine (roughjs). Jamais de SVG ni
// d'image venus de l'IA. Validation : `parseHandNote` (src/core/handnote.ts).

/** Point d'un croquis, dans la grille de l'IA : x de 0 (gauche) à 100 (droite), y de 0 (haut) à 60 (bas). */
export type SketchPoint = [number, number]

/** Encres du carnet. Par défaut : structure au crayon (`black`), forces en rouge, légendes en bleu. */
export type SketchInk = 'blue' | 'red' | 'green' | 'black'

/** Dipôles et éléments mécaniques tracés entre deux points (symboles DIN EN 60617 pour les circuits). */
export type SketchTwoPole =
  | 'spring'
  | 'damper'
  | 'resistor'
  | 'capacitor'
  | 'inductor'
  | 'voltage_source'
  | 'current_source'

export type SketchItem =
  /** `dashed` : arête cachée ; `dashdot` : axe de symétrie (trait mixte du dessin technique). */
  | { kind: 'line'; from: SketchPoint; to: SketchPoint; dashed?: boolean; dashdot?: boolean; color?: SketchInk }
  /** Force ou vecteur : la pointe est en `to`. */
  | { kind: 'arrow'; from: SketchPoint; to: SketchPoint; label?: string; color?: SketchInk }
  /** `at` = coin supérieur gauche. Une poutre est un rectangle plat ; `hatch` hachure l'intérieur (mur, coupe). */
  | { kind: 'rect'; at: SketchPoint; w: number; h: number; hatch?: boolean; label?: string; color?: SketchInk }
  | { kind: 'circle'; at: SketchPoint; r: number; label?: string; color?: SketchInk }
  | { kind: 'polyline'; points: SketchPoint[]; closed?: boolean; color?: SketchInk }
  /** Courbe lisse passant par les points (allure d'un diagramme, d'une déformée). */
  | { kind: 'curve'; points: SketchPoint[]; color?: SketchInk }
  | { kind: 'text'; at: SketchPoint; text: string; color?: SketchInk }
  /** `at` = point d'appui sous la poutre. */
  | { kind: 'festlager' | 'loslager'; at: SketchPoint }
  /** Encastrement : mur à gauche ou à droite du point. */
  | { kind: 'einspannung'; at: SketchPoint; side: 'left' | 'right' }
  | { kind: 'moment'; at: SketchPoint; r: number; ccw: boolean; label?: string; color?: SketchInk }
  | { kind: SketchTwoPole; from: SketchPoint; to: SketchPoint; label?: string }
  | { kind: 'ground'; at: SketchPoint }
  | { kind: 'node'; at: SketchPoint; label?: string }
  /** Cote (Bemaßung) entre deux points. */
  | { kind: 'dim'; from: SketchPoint; to: SketchPoint; label: string }
  /** Axes d'un diagramme : origine `at`, axe x vers la droite (longueur w), axe y vers le haut (longueur h). */
  | { kind: 'axes'; at: SketchPoint; w: number; h: number; x?: string; y?: string }

export interface Sketch {
  /** Ce que montre le croquis, en une phrase (allemand). */
  caption: string
  items: SketchItem[]
}

/** Carte mentale (matières à apprendre par cœur) : un thème, 3 à 6 branches, 0 à 4 feuilles par branche. */
export interface MindMap {
  center: string
  branches: Array<{ label: string; children: string[] }>
}

export interface HandNoteFormula {
  /** LaTeX sans délimiteurs. */
  tex: string
  /** Sens des grandeurs et unités. */
  legend: string
}

/** Contenu d'une note manuscrite (allemand). Les textes peuvent contenir des formules entre $…$. */
export interface HandNoteContent {
  title: string
  /** Idée centrale en 1 à 3 phrases. */
  idea: string
  /** Termes surlignés en jaune ; chacun figure dans `idea` ou `steps`. */
  highlights: string[]
  formulas: HandNoteFormula[]
  steps: string[]
  /** Erreur typique (barrée en rouge) et énoncé juste. */
  trap: { wrong: string; right: string } | null
  /** Moyen mnémotechnique ou analogie. */
  tip: string
  /** Question pour se tester. */
  check: string
  sketch: Sketch | null
  map: MindMap | null
}

export type HandNoteSourceKind = 'fiche' | 'card'

/** Note manuscrite enregistrée (table `handnotes`, base v4). */
export interface HandNote {
  /** `fiche:<id>` ou `card:<id>` : une note par fiche ou par carte, remplacée à chaque régénération. */
  id: string
  sourceKind: HandNoteSourceKind
  sourceId: string
  subjectId: string
  /** Empreinte du texte envoyé à l'IA : si la fiche ou la carte change ensuite, l'interface le signale. */
  sourceDigest: string
  content: HandNoteContent
  /** Graine du tracé à main levée : la note se redessine toujours à l'identique. */
  seed: number
  createdAt: string
}
