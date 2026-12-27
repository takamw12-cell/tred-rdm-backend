import type { PracticePack } from "./types";

export const frPractice: PracticePack = {
  ui: {
    section: {
      title: "Calculateur d'efforts intérieurs",
      shear: "Effort tranchant V",
      moment: "Moment fléchissant M",
      maxShear: "Effort tranchant maximal :",
      maxMoment: "Moment maximal :",
      at: "à",
      hint: "Un moment positif est dessiné vers le bas, du côté de la poutre qui est tendu. Certains cours le dessinent vers le haut : la courbe est alors inversée. L'effort tranchant maximal est donné sans signe ; lis le signe sur la courbe.",
    },
    inertia: {
      title: "Calculateur de sections",
      shape: "Section",
      shapes: { rect: "Rectangle", circle: "Disque", pipe: "Tube rond", triangle: "Triangle", ibeam: "Profilé en I" },
      dimensions: { b: "Largeur", h: "Hauteur", d: "Diamètre (intérieur pour un tube)", D: "Diamètre extérieur", B: "Largeur des semelles", H: "Hauteur totale", s: "Épaisseur de l'âme", t: "Épaisseur des semelles" },
      area: "Aire A :",
      i: "Moment quadratique I :",
      w: "Module de flexion W :",
      invalid: "Vérifie les dimensions : elles doivent être supérieures à 0, et l'intérieur plus petit que l'extérieur.",
      hint: "Calcul autour de l'axe horizontal qui passe par le centre de gravité (en pointillés). Les congés du profilé en I sont ignorés : les valeurs des catalogues sont donc un peu plus grandes.",
    },
    exercise: { a: "Ta réaction A", b: "Ta réaction B", check: "Vérifier", right: "Bravo ! Les deux réactions sont justes.", wrong: "Pas encore. Reprends d'abord les moments autour de A.", empty: "Entre les deux réactions sous forme de nombres.", solution: "Voir la solution" },
  },
  topics: {
    aufgaben: {
      title: "Réactions d'appui : 5 exercices corrigés | TRED",
      description: "Cinq exercices corrigés sur les réactions d'appui : force ponctuelle, charge répartie, charge triangulaire, porte-à-faux. Entre ta réponse et vérifie-la.",
      h1: "Réactions d'appui : 5 exercices corrigés",
      lead: "Cherche d'abord, regarde ensuite. Les exercices deviennent peu à peu plus difficiles, et chacun a sa solution détaillée.",
      sections: [
        {
          h2: "La méthode, la même à chaque fois",
          blocks: [
            { steps: [
              "Remplace une charge répartie par sa résultante et note où elle agit.",
              "Écris la somme des moments autour de A. Il ne reste que B comme inconnue.",
              "Trouve A avec la somme des forces verticales.",
              "Vérifie avec les moments autour de B.",
            ] },
            "Toutes les charges vont vers le bas, et tu supposes les réactions vers le haut. Il n'y a pas de force horizontale ici.",
          ],
        },
        {
          h2: "Pour s'échauffer",
          blocks: [
            { exercise: {
              id: "force",
              title: "Exercice 1 : une force ponctuelle",
              given: "Une poutre de 5 m repose sur ses deux extrémités. Une force F = 10 kN appuie à 2 m de A.",
              lines: ["Moments autour de A :", "Forces verticales :"],
              result: "A = 6 kN, B = 4 kN. La charge est plus près de A, donc A porte plus.",
            } },
            { exercise: {
              id: "two",
              title: "Exercice 2 : deux forces ponctuelles",
              given: "La poutre mesure 4 m. F₁ = 4 kN agit à 1 m à droite de A, et F₂ = 8 kN à 3 m à droite de A.",
              lines: ["Moments autour de A, chaque force avec son propre bras de levier :", "Forces verticales :"],
              result: "A = 5 kN, B = 7 kN.",
            } },
          ],
        },
        {
          h2: "Avec une charge répartie",
          blocks: [
            { exercise: {
              id: "mixed",
              title: "Exercice 3 : charge répartie et force ponctuelle",
              given: "Une charge q = 3 kN/m couvre les 6 m de la poutre. Une force F = 6 kN s'ajoute à 2 m à droite de A.",
              lines: ["Résultante de la charge répartie, au milieu, à 3 m :", "Moments autour de A :", "Forces verticales :"],
              result: "A = 13 kN, B = 11 kN. Ensemble, cela fait 24 kN, exactement autant que les charges.",
            } },
            { exercise: {
              id: "triangle",
              title: "Exercice 4 : charge triangulaire",
              given: "Sur 6 m, la charge augmente régulièrement de 0 en A jusqu'à 4 kN/m en B.",
              lines: ["Résultante, c'est-à-dire l'aire du triangle :", "Elle agit aux deux tiers de la longueur, à 4 m à droite de A :", "Forces verticales :"],
              result: "A = 4 kN, B = 8 kN. L'appui du côté chargé porte deux fois plus.",
            } },
          ],
        },
        {
          h2: "Quand la poutre dépasse",
          blocks: [
            { exercise: {
              id: "overhang",
              title: "Exercice 5 : charge en porte-à-faux",
              given: "La poutre mesure 6 m. A est à l'extrémité gauche, B à 4 m à sa droite. Une force F = 6 kN appuie sur l'extrémité droite, qui est libre.",
              lines: ["Moments autour de A :", "Forces verticales :"],
              result: "A = −3 kN, B = 9 kN. Le signe moins n'est pas une erreur : la poutre veut se soulever à gauche, et A doit la retenir.",
            } },
            "C'est comme un plongeoir. Quand tu es au bout, les vis à l'arrière sont tirées vers le haut.",
          ],
        },
        {
          h2: "Continue avec tes propres exercices",
          blocks: [
            "Dépose ta feuille d'exercices dans TRED. Pour ce type de problème, un solveur de statique fait les calculs, et TRED te demande l'étape suivante avant de la montrer.",
          ],
        },
      ],
      faq: [
        { q: "Pourquoi écrire les moments autour d'un appui ?", a: "Parce que la force de cet appui n'a alors plus de bras de levier et disparaît. Il reste une équation avec une seule inconnue." },
        { q: "Que faire avec une force inclinée ?", a: "Décompose-la en une partie horizontale F · cos α et une partie verticale F · sin α, si α est mesuré depuis l'horizontale. L'articulation reprend la partie horizontale." },
        { q: "Mon résultat a le mauvais signe. Que faire ?", a: "Note le sens de rotation positif, puis relis les termes un par un. Souvent, un seul moment tourne dans le mauvais sens." },
      ],
    },
    schnittgroessen: {
      title: "Effort tranchant et moment fléchissant : calculateur | TRED",
      description: "Trace l'effort tranchant et le moment fléchissant d'une poutre sur deux appuis : calculateur en ligne, moment maximal, exemple corrigé et erreurs fréquentes.",
      h1: "Effort tranchant et moment fléchissant",
      lead: "À quel endroit la poutre souffre-t-elle le plus ? Entre tes valeurs et regarde les deux courbes se dessiner.",
      sections: [
        {
          h2: "Calculateur pour une poutre sur deux appuis",
          blocks: [
            "Mets 0 pour une charge qui n'existe pas. Déplace la force et regarde l'angle de la courbe du moment se déplacer avec elle.",
            { widget: "section" },
          ],
        },
        {
          h2: "Que sont les efforts intérieurs ?",
          blocks: [
            "Imagine que tu scies la poutre à un endroit. Pour que le morceau de gauche ne bouge pas, tu devrais le tenir au niveau de la coupe. Ce que ta main doit faire là, ce sont les efforts intérieurs.",
            { list: [
              "L'effort tranchant V empêche les deux moitiés de glisser l'une contre l'autre.",
              "Le moment fléchissant M empêche la poutre de se plier à cet endroit.",
              "L'effort normal N tire ou pousse le long de la poutre. Avec des charges seulement verticales, il est nul.",
            ] },
          ],
        },
        {
          h2: "Exemple corrigé",
          blocks: [
            { example: {
              title: "Poutre avec une force ponctuelle",
              given: "Données : l = 4 m, F = 6 kN, a = 1 m. Réactions : A = 4,5 kN, B = 1,5 kN",
              lines: ["Coupe à gauche de la force :", "Moment juste sous la force :", "Coupe à droite de la force :", "Vérification à l'appui B, où le moment doit être nul :"],
              tex: [
                String.raw`V=A=4{,}5\,\mathrm{kN}\qquad M(x)=4{,}5\,\mathrm{kN}\cdot x`,
                String.raw`M(1\,\mathrm{m})=4{,}5\,\mathrm{kNm}`,
                String.raw`V=A-F=-1{,}5\,\mathrm{kN}`,
                String.raw`4{,}5\,\mathrm{kN}\cdot 4\,\mathrm{m}-6\,\mathrm{kN}\cdot 3\,\mathrm{m}=0`,
              ],
              result: "Le moment maximal vaut 4,5 kNm, juste sous la force.",
            } },
          ],
        },
        {
          h2: "Trois règles pour vérifier une courbe",
          blocks: [
            { tex: String.raw`\frac{\mathrm{d}M}{\mathrm{d}x}=V\qquad \frac{\mathrm{d}V}{\mathrm{d}x}=-q` },
            { list: [
              "Là où une force ponctuelle agit, V saute exactement de cette valeur et M forme un angle.",
              "Sous une charge répartie constante, V descend en ligne droite et M est une parabole.",
              "Là où V passe par zéro, M atteint un maximum ou un minimum.",
            ] },
          ],
        },
        {
          h2: "Les erreurs fréquentes",
          blocks: [
            { list: [
              "Les réactions d'appui sont fausses. Tous les efforts intérieurs le sont alors aussi : vérifie-les d'abord.",
              "Toute la charge répartie est comptée, alors que la coupe n'en contient qu'une partie.",
              "La convention de signe change entre la gauche et la droite de la coupe. Choisis un côté et garde-le.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Pourquoi mon cours a-t-il des signes inversés ?", a: "En France, beaucoup de cours définissent les efforts avec la partie droite de la poutre, ce qui change le signe de V, et parfois celui de M. Les valeurs sans signe restent les mêmes. Garde la convention de ton cours." },
        { q: "Quel effort sert à calculer la contrainte de flexion ?", a: "Le moment fléchissant. La plus grande contrainte, au bord, vaut σ = M / W. Le module de flexion W dépend seulement de la section." },
        { q: "Le calculateur accepte-t-il une poutre encastrée ?", a: "Non, il traite seulement la poutre sur deux appuis. Pour un autre système, tu peux déposer ton exercice dans TRED." },
        { q: "Puis-je dimensionner une vraie pièce avec ?", a: "Non. Il sert à apprendre. Une pièce réelle doit être vérifiée par un professionnel selon les normes en vigueur." },
      ],
    },
    traegheitsmoment: {
      title: "Moment quadratique : calculateur et formules | TRED",
      description: "Calcule le moment quadratique et le module de flexion d'un rectangle, disque, tube, triangle ou profilé en I. Formules, exemple et théorème de Huygens.",
      h1: "Calculer un moment quadratique",
      lead: "Une planche posée à plat plie bien plus facilement que sur la tranche. Le moment quadratique te dit de combien.",
      sections: [
        {
          h2: "Calculateur pour cinq sections",
          blocks: ["Choisis la forme et entre les dimensions en millimètres. La formule s'affiche juste en dessous.", { widget: "inertia" }],
        },
        {
          h2: "L'idée : de la matière loin du milieu",
          blocks: [
            "Tiens une règle à plat et appuie dessus : elle plie tout de suite. Tourne-la sur la tranche, et elle ne bouge presque plus. La matière est la même, elle est seulement plus loin du milieu.",
            "C'est pourquoi la hauteur compte à la puissance trois. Deux fois plus haut, cela donne un moment quadratique huit fois plus grand. Pour la même raison, les poutres en acier ont leurs semelles épaisses tout en haut et tout en bas.",
          ],
        },
        {
          h2: "Exemple : à plat ou sur la tranche ?",
          blocks: [
            { example: {
              title: "Rectangle de 40 mm × 60 mm",
              given: "On cherche I pour les deux positions",
              lines: ["Sur la tranche, donc b = 40 mm et h = 60 mm :", "À plat, donc b = 60 mm et h = 40 mm :"],
              tex: [
                String.raw`\begin{aligned}I&=\frac{40\cdot 60^3}{12}\,\mathrm{mm^4}\\[4pt]&=720\,000\,\mathrm{mm^4}=72\,\mathrm{cm^4}\end{aligned}`,
                String.raw`\begin{aligned}I&=\frac{60\cdot 40^3}{12}\,\mathrm{mm^4}\\[4pt]&=320\,000\,\mathrm{mm^4}=32\,\mathrm{cm^4}\end{aligned}`,
              ],
              result: "Sur la tranche, la poutre est 2,25 fois plus rigide qu'à plat, pour le même poids.",
            } },
          ],
        },
        {
          h2: "Sections composées : le théorème de Huygens",
          blocks: [
            "Quand une partie n'est pas centrée sur l'axe commun, un terme s'ajoute. Ici, a est la distance entre le centre de gravité de la partie et l'axe commun.",
            { tex: String.raw`I=\sum\left(I_i+A_i\,a_i^2\right)` },
            { steps: ["Découpe la section en rectangles, disques et triangles.", "Trouve le centre de gravité commun.", "Pour chaque partie, calcule son propre I et le terme de Huygens.", "Additionne le tout. Les trous se soustraient."] },
          ],
        },
        {
          h2: "Les erreurs fréquentes",
          blocks: [
            { list: [
              "Inverser largeur et hauteur. La hauteur est toujours perpendiculaire à l'axe de flexion.",
              "Se tromper d'unité : 1 cm⁴ vaut 10 000 mm⁴, pas 10.",
              "Additionner des modules de flexion. C'est faux : calcule d'abord le I total, puis divise par la distance au bord.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Est-ce la même chose que le moment d'inertie ?", a: "Beaucoup de cours disent « moment d'inertie » pour le moment quadratique, exprimé par exemple en cm⁴. Le moment d'inertie de masse est autre chose : il dit si un corps est difficile à faire tourner, en kg · m²." },
        { q: "À quoi sert le module de flexion ?", a: "À calculer la contrainte : σ = M / W. Pour la flèche, tu as besoin du moment quadratique." },
        { q: "Quelle valeur prendre pour la torsion ?", a: "Pour un disque ou un tube rond, le moment quadratique polaire, qui vaut deux fois I. Les autres formes ont leur propre constante de torsion." },
      ],
    },
    karteikarten: {
      title: "Créer des flashcards depuis un PDF avec l'IA | TRED",
      description: "Transforme ton cours en PDF en flashcards avec l'IA et commence à réviser tout de suite. La méthode, et comment repérer une bonne carte. Gratuit en bêta.",
      h1: "Transforme ton PDF en flashcards",
      lead: "Écrire des cartes prend tout un après-midi. TRED lit ton chapitre et te propose les douze premières, pour que tu commences à réviser tout de suite.",
      sections: [
        {
          h2: "Comment faire",
          blocks: [
            { steps: [
              "Crée un compte gratuit et dépose ton PDF. Word, PowerPoint et les photos marchent aussi.",
              "Ouvre « Mes cartes » et choisis le document.",
              "TRED écrit jusqu'à douze cartes sur les notions, les formules et les méthodes.",
              "Révise-les tout de suite. Une carte ne te plaît pas ? Supprime-la.",
            ] },
            "Dépose plutôt un chapitre à la fois que tout le cours. Dans un document très long, TRED ne lit que des extraits pour faire les cartes.",
          ],
        },
        {
          h2: "Reconnaître une bonne carte",
          blocks: [
            "Une bonne carte pose une seule question. Tu sais tout de suite si ta réponse est juste. Touche une question pour voir sa réponse.",
            { cards: [
              { q: "Pourquoi la réaction A disparaît-elle quand on écrit les moments autour de A ?", a: "Son bras de levier est nul." },
              { q: "Que devient I si on double la hauteur d'un rectangle ?", a: "Il est huit fois plus grand, car h compte à la puissance trois." },
              { q: "Où agit la résultante d'une charge triangulaire ?", a: "À un tiers de la longueur, mesuré depuis le côté le plus chargé." },
              { q: "Mauvaise carte : « Explique la statique. » Où est le problème ?", a: "La question est trop large. Tu ne sais jamais si tu y as vraiment répondu." },
            ] },
          ],
        },
        {
          h2: "Réviser juste avant d'oublier",
          blocks: [
            "Après chaque carte, tu dis comment c'était : « À revoir », « Difficile », « Bien » ou « Facile ». Une carte que tu ne savais pas revient le lendemain. Une carte facile ne revient que bien plus tard.",
            "Tu ne révises donc que ce qui est prévu aujourd'hui. Dix minutes dans le bus suffisent souvent.",
          ],
        },
        {
          h2: "Ce que tu dois vérifier toi-même",
          blocks: ["Une IA peut mal lire une formule, surtout sur un scan de mauvaise qualité. Compare les nouvelles cartes avec ton cours avant de les apprendre. En faisant cela, tu en apprends déjà la moitié."],
        },
      ],
      faq: [
        { q: "Est-ce vraiment gratuit ?", a: "Pendant la bêta, oui, et sans donnée de paiement. Les fonctions d'IA ont un quota limité. Réviser tes cartes n'y touche pas." },
        { q: "Combien de cartes vais-je obtenir avec un PDF ?", a: "Jusqu'à douze par passage. Si tu recommences, TRED laisse de côté les questions que tu as déjà." },
        { q: "Puis-je écrire mes propres cartes ?", a: "Oui. Tu peux aussi créer des cartes à partir d'une explication du chat." },
      ],
    },
    zusammenfassen: {
      title: "Résumer un cours avec l'IA, et le retenir | TRED",
      description: "Résume ton cours avec l'IA : antisèche avec numéros de page, formulaire en PDF et quatre questions pour vraiment comprendre un chapitre.",
      h1: "Résume ton cours avec l'IA",
      lead: "120 diapos, et l'examen est la semaine prochaine. TRED en sort l'essentiel et te dit à quelle page le trouver.",
      sections: [
        {
          h2: "Trois façons d'obtenir un résumé",
          blocks: [
            { list: [
              "L'antisèche : les trois notions les plus difficiles et les trois formules les plus importantes de ton document, avec leur page.",
              "Le formulaire : les formules d'une matière sur quelques pages, à enregistrer en PDF.",
              "Une question dans le chat : « Résume-moi le chapitre 3 » ou « De quelles formules ai-je besoin pour l'examen ? »",
            ] },
            "Dépose ton cours en PDF, Word ou PowerPoint. Avec un seul chapitre, le résultat est plus précis qu'avec tout le semestre.",
          ],
        },
        {
          h2: "Pourquoi lire ne suffit pas",
          blocks: ["Un résumé tout prêt rassure, car tout semble familier. Le jour de l'examen, tu découvres que reconnaître n'est pas savoir faire. Prends donc le résumé comme un point de départ, pas comme une arrivée."],
        },
        {
          h2: "Quatre questions par chapitre",
          blocks: [
            { steps: [
              "Quel problème ce chapitre permet-il de résoudre ?",
              "De quelle formule ai-je besoin, et que veut dire chaque lettre ?",
              "À quoi ressemble un exercice typique ?",
              "Quelle erreur puis-je facilement faire ?",
            ] },
            "Si tu réponds aux quatre sans ton cours, tu as compris le chapitre.",
          ],
        },
        {
          h2: "Exemple : un chapitre sur une fiche",
          blocks: [
            { example: {
              title: "Flexion des poutres droites",
              given: "Problème : la poutre tient-elle, ou la contrainte est-elle trop grande ?",
              lines: ["Formule de la plus grande contrainte, au bord. M est le moment fléchissant, W le module de flexion :", "Exercice typique : M = 4,5 kNm, rectangle de 40 mm × 60 mm, donc W = 24 cm³ :"],
              tex: [String.raw`\sigma_{\max}=\frac{M}{W}`, String.raw`\begin{aligned}\sigma_{\max}&=\frac{4\,500\,000\,\mathrm{Nmm}}{24\,000\,\mathrm{mm^3}}\\[4pt]&=187{,}5\,\tfrac{\mathrm{N}}{\mathrm{mm^2}}\end{aligned}`],
              result: "Erreur facile : oublier de convertir les kNm en Nmm. 1 kNm vaut 1 000 000 Nmm.",
            } },
          ],
        },
        {
          h2: "Ensuite : fais-toi interroger",
          blocks: ["Transforme le chapitre en flashcards ou demande un exercice dans le chat. Tu verras vite ce qui manque encore, pendant que tu as le temps d'y remédier."],
        },
      ],
      faq: [
        { q: "L'IA peut-elle oublier un point important ?", a: "Oui. Un résumé laisse toujours quelque chose de côté. Compare-le avec le plan de ton cours et avec d'anciens sujets d'examen." },
        { q: "Est-ce que c'est payant ?", a: "Pendant la bêta, l'accès est gratuit. Tu peux créer trois antisèches par jour, et les fonctions d'IA ont un quota limité." },
        { q: "Ai-je le droit de déposer le cours de mon prof ?", a: "En cas de doute, demande-lui. Avec tes propres notes, la question ne se pose pas." },
      ],
    },
  },
};
