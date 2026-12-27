import { frPractice } from "./fr-practice";
import type { TopicPack } from "./types";

export const fr: TopicPack = {
  ui: {
    ...frPractice.ui,
    cta: "Essai gratuit",
    note: "Bêta : l'accès est gratuit. Aucune donnée de paiement demandée.",
    faqTitle: "Questions fréquentes",
    moreTitle: "Cela peut aussi t'aider",
    closing: "Dépose un chapitre et pose la question qui te bloque en ce moment.",
    storyAlt: "Scène d'une vidéo TRED : deux personnages dessinés à côté d'un burger géant serré par un élastique.",
    storyCaption: "Scène d'une vidéo TRED sur la question « Pourquoi serre-t-on les vis ? » : l'élastique serre le burger comme la vis serre deux pièces.",
    beam: {
      title: "Calculateur de réactions d'appui",
      length: "Longueur l",
      force: "Force F",
      position: "Distance a entre la force et A",
      load: "Charge répartie q",
      reactionA: "Appui A :",
      reactionB: "Appui B :",
      invalid: "Vérifie les valeurs : l doit être supérieure à 0, et a comprise entre 0 et l.",
      drawing: "Poutre sur deux appuis A et B, avec une force ponctuelle F et une charge répartie q",
    },
    plan: {
      title: "De combien de temps as-tu besoin ?",
      chapters: "Nombre de chapitres, toutes matières comprises",
      perDay: "Temps de travail par jour",
      result: "Environ {h} heures, réparties sur {d} jours de travail.",
      hint: "Calcul fait avec deux blocs de 2 h 15 par chapitre. Ajoute tes jours de repos et une marge.",
      blocks: ["2 h 15 (un bloc)", "4 h 30 (deux blocs)", "6 h 45 (trois blocs)"],
    },
  },
  topics: {
    ...frPractice.topics,
    studium: {
      title: "Tuteur IA pour tes études : il part de ton cours | TRED",
      description: "Un tuteur IA qui travaille avec tes propres cours : explications au tableau, cartes de révision, planning et courtes vidéos. Gratuit pendant la bêta.",
      h1: "Un tuteur IA qui connaît ton cours",
      lead: "Tu es devant la diapo 47 et une étape t'échappe. TRED lit ton cours, t'explique cet endroit précis et vérifie que tu as compris.",
      sections: [
        {
          h2: "Ce qu'un tuteur IA doit savoir faire",
          blocks: [
            "Une solution toute faite ne t'aide pas beaucoup à l'examen, où tu seras seul devant ta feuille. Un bon tuteur t'amène à trouver toi-même l'étape suivante.",
            { list: [
              "Il part de ton cours : les notations et les formules sont celles de ton prof.",
              "Il t'indique la page à relire.",
              "Il te pose des questions au lieu de dérouler du texte.",
              "Il te le dit quand tes documents ne répondent pas à la question.",
            ] },
          ],
        },
        {
          h2: "Comment travailler avec TRED",
          blocks: [
            { steps: [
              "Dépose ton cours, tes diapos ou tes annales.",
              "Écris là où tu bloques. Une demi-phrase suffit.",
              "TRED construit l'explication au tableau, étape par étape, et t'interroge en chemin.",
              "Transforme le chapitre en cartes. Celles que tu as ratées reviennent le lendemain.",
            ] },
            "Tu as cherché et tu restes bloqué ? Demande la solution. TRED la déroule alors avec toi, étape par étape.",
          ],
        },
        {
          h2: "Quand lire ne suffit pas : une courte vidéo",
          blocks: [
            "Certaines idées ont besoin d'une image. À partir d'une question, TRED peut créer une petite histoire dessinée. Tu choisis séparément la langue que tu écoutes et celle que tu lis.",
            { widget: "story" },
          ],
        },
        {
          h2: "Ce qui reste ton travail",
          blocks: [
            "Un tuteur IA peut se tromper. Compare les résultats importants avec ton cours, et termine toujours par des exercices faits sans aide. Vérifie aussi que tu as le droit de déposer les documents écrits par d'autres. Pour tes propres notes, la question ne se pose pas.",
          ],
        },
      ],
      faq: [
        { q: "Pour quelles matières TRED est-il fait ?", a: "TRED est le plus solide en ingénierie, où des solveurs calculent les chiffres. Avec tes documents, tu peux aussi travailler le droit, la médecine ou l'économie." },
        { q: "TRED est-il payant ?", a: "Pendant la bêta, l'accès est gratuit et aucune donnée de paiement n'est demandée. Les fonctions lourdes, comme les vidéos, consomment un crédit limité." },
        { q: "Dans quelles langues TRED répond-il ?", a: "Dans douze langues, dont le français, l'allemand, l'anglais, l'espagnol et l'arabe. Ton cours peut rester dans sa langue d'origine." },
      ],
    },
    ingenieur: {
      title: "Tuteur IA pour élèves ingénieurs, avec solveurs | TRED",
      description: "Tuteur IA pour la mécanique, l'électricité, la thermodynamique et les maths. Des solveurs calculent, le tableau montre la méthode. Avec un exemple corrigé.",
      h1: "Le tuteur IA des élèves ingénieurs",
      lead: "En ingénierie, un signe peut changer tout le résultat. TRED sépare donc les rôles : le modèle de langage explique, un solveur calcule.",
      sections: [
        {
          h2: "Pourquoi un modèle de langage se trompe en calcul",
          blocks: [
            "Un modèle de langage enchaîne des mots qui vont bien ensemble. Pour une explication, cela marche souvent. Pour un système à cinq inconnues, le résultat peut sembler juste et être faux.",
            "TRED confie donc ces calculs à un solveur, un programme qui donne le même résultat pour les mêmes données. Il te reste une chose à vérifier : que l'énoncé a été bien lu.",
          ],
        },
        {
          h2: "Un exemple en électricité",
          blocks: [
            { example: {
              title: "Le pont diviseur de tension",
              given: "Données : U = 12 V, R₁ = 100 Ω, R₂ = 200 Ω en série",
              lines: ["Le même courant traverse les deux résistances :", "La tension aux bornes de la seconde vaut :"],
              tex: [String.raw`I=\frac{U}{R_1+R_2}=\frac{12\,\mathrm{V}}{300\,\Omega}=40\,\mathrm{mA}`, String.raw`U_2=I\cdot R_2=40\,\mathrm{mA}\cdot 200\,\Omega=8\,\mathrm{V}`],
              result: "Vérification : U₁ = 4 V, et 4 V + 8 V = 12 V.",
            } },
            "Prends l'habitude de cette vérification finale. Elle fait ressortir la plupart des erreurs de calcul pendant l'examen, quand tu peux encore les corriger.",
          ],
        },
        {
          h2: "Les matières qui ont un solveur",
          blocks: [
            { list: [
              "Mécanique : réactions d'appui et efforts internes",
              "Électricité : circuits en courant continu et alternatif",
              "Thermodynamique : transformations des gaz parfaits",
              "Mathématiques : dérivées, intégrales, systèmes d'équations",
            ] },
            "Pour les autres sujets, TRED s'appuie sur ton cours et sur des sources reconnues. S'il n'existe pas de solveur pour une matière, TRED te le dit.",
          ],
        },
        {
          h2: "Passer de « j'ai compris » à « je sais faire »",
          blocks: [
            { steps: [
              "Fais un exercice de TD avec TRED.",
              "Ferme TRED et refais le même exercice seul, sur papier.",
              "Demande un exercice semblable avec d'autres valeurs.",
              "Juste avant l'examen, fais une annale en temps limité.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Puis-je photographier un énoncé ?", a: "Oui. TRED lit la photo et te montre ce qu'il a reconnu. Sur un schéma, vérifie les valeurs avant de calculer." },
        { q: "TRED est-il utile en première année ?", a: "Oui. Tu peux demander à tout moment une étape plus simple ou une comparaison avec la vie courante." },
        { q: "Puis-je l'utiliser pour un devoir noté ?", a: "C'est ton école qui fixe la règle. TRED sert à apprendre : ce que tu rends doit être ton travail." },
      ],
    },
    mechanik: {
      title: "Apprendre la mécanique avec l'IA : statique, poutres | TRED",
      description: "Comprendre la mécanique (Engineering Mechanics) : isoler, écrire l'équilibre, trouver les efforts internes. Console corrigée, pièges et tuteur IA pour s'exercer.",
      h1: "Apprendre la mécanique, étape par étape",
      lead: "Presque tous les exercices de statique commencent pareil : isoler, écrire l'équilibre, résoudre. Quand ces trois étapes sont solides, le plus dur est fait.",
      sections: [
        {
          h2: "La méthode pour un exercice de statique",
          blocks: [
            { steps: [
              "Isole la pièce : enlève les appuis et dessine à leur place les forces qu'ils exercent.",
              "Fixe les signes : écris à côté du schéma quel sens est positif.",
              "Écris l'équilibre : deux sommes de forces et une somme de moments.",
              "Choisis bien ton point : là où passent le plus de forces inconnues.",
              "Vérifie : refais la somme des moments autour d'un autre point.",
            ] },
            { tex: String.raw`\sum F_x=0\qquad \sum F_y=0\qquad \sum M=0` },
          ],
        },
        {
          h2: "Exemple : la poutre en console",
          blocks: [
            { example: {
              title: "Console avec une force au bout",
              given: "Données : l = 2 m, F = 3 kN vers le bas à l'extrémité libre",
              lines: ["Forces verticales :", "Moments autour de l'encastrement A :"],
              tex: [String.raw`A_y-F=0\;\Rightarrow\;A_y=3\,\mathrm{kN}`, String.raw`M_A-F\cdot l=0\;\Rightarrow\;M_A=3\,\mathrm{kN}\cdot 2\,\mathrm{m}=6\,\mathrm{kN\,m}`],
              result: "Le moment fléchissant est maximal à l'encastrement. C'est là que la poutre cède en premier.",
            } },
            "Tu peux le sentir avec une règle. Tiens-la au bord d'une table et appuie sur le bout libre : elle plie surtout près de ta main.",
          ],
        },
        {
          h2: "Trois erreurs qui coûtent des points",
          blocks: [
            { list: [
              "Oublier le moment d'encastrement. Un encastrement apporte trois inconnues : deux forces et un moment.",
              "Mal remplacer la charge répartie. Sa résultante passe par le centre de gravité de la surface de charge : pour une charge triangulaire, ce n'est pas le milieu.",
              "Changer de convention de signe en route. Un résultat négatif est permis : la force est simplement dans l'autre sens.",
            ] },
          ],
        },
        {
          h2: "Ce que TRED fait avec toi",
          blocks: [
            "Dépose ton cours de mécanique et pose ta question. TRED dessine le schéma au tableau, un solveur calcule les réactions d'appui et les efforts internes, et tu réponds à des questions sur les étapes entre les deux. Tu travailles ainsi avec les notations de ton prof.",
          ],
        },
      ],
      faq: [
        { q: "Qu'est-ce que les efforts internes ?", a: "L'effort normal, l'effort tranchant et le moment fléchissant. Ils décrivent ce qui passe à travers une coupure imaginaire de la poutre." },
        { q: "Quelle est la différence entre statique et résistance des matériaux ?", a: "La statique cherche les forces sur un corps au repos. La résistance des matériaux regarde ce que ces forces provoquent à l'intérieur : contraintes et déformations." },
        { q: "Comment préparer un examen de mécanique ?", a: "Fais beaucoup d'exercices seul et jusqu'au bout. Ne lis le corrigé que lorsque tu as un résultat, ou que tu sais dire exactement où tu bloques." },
      ],
    },
    lagerkraefte: {
      title: "Réactions d'appui : calculateur, formule, exemple | TRED",
      description: "Calculer les réactions d'appui d'une poutre sur deux appuis : calculateur en ligne, formules, exemple corrigé avec vérification et erreurs fréquentes.",
      h1: "Calculer les réactions d'appui",
      lead: "Une poutre repose sur deux appuis et porte une charge. Combien porte chaque appui ? Voici le calculateur, et la méthode qui se cache derrière.",
      sections: [
        {
          h2: "Calculateur pour une poutre sur deux appuis",
          blocks: [
            "Entre tes valeurs. Mets 0 pour une charge qui n'existe pas. Les charges vont vers le bas, les réactions vers le haut.",
            { widget: "beam" },
          ],
        },
        {
          h2: "L'idée : porter une planche à deux",
          blocks: [
            "Imagine deux amis qui portent une planche avec un pack d'eau dessus. Si le pack est près de toi, tu portes plus. C'est exactement ce que tu calcules : l'appui le plus proche de la charge en prend la plus grande part.",
          ],
        },
        {
          h2: "Les formules",
          blocks: [
            "Pour une force F à la distance a de l'appui A, et une charge répartie q sur toute la longueur l :",
            { tex: String.raw`B=\frac{F\,a}{l}+\frac{q\,l}{2}` },
            { tex: String.raw`A=\frac{F\,(l-a)}{l}+\frac{q\,l}{2}` },
            "Inutile de les apprendre par cœur. Elles viennent toutes les deux de la somme des moments autour d'un appui.",
          ],
        },
        {
          h2: "Exemple corrigé",
          blocks: [
            { example: {
              title: "Poutre avec une force ponctuelle",
              given: "Données : l = 4 m, F = 6 kN, a = 1 m",
              lines: ["Moments autour de A. La réaction A disparaît, car son bras de levier est nul :", "Forces verticales :", "Vérification avec les moments autour de B :"],
              tex: [
                String.raw`B\cdot 4\,\mathrm{m}-6\,\mathrm{kN}\cdot 1\,\mathrm{m}=0\;\Rightarrow\;B=1{,}5\,\mathrm{kN}`,
                String.raw`A+B-F=0\;\Rightarrow\;A=4{,}5\,\mathrm{kN}`,
                String.raw`6\,\mathrm{kN}\cdot 3\,\mathrm{m}-4{,}5\,\mathrm{kN}\cdot 4\,\mathrm{m}=0`,
              ],
              result: "A = 4,5 kN et B = 1,5 kN. L'appui A, le plus proche, porte les trois quarts de la charge.",
            } },
          ],
        },
        {
          h2: "Les erreurs fréquentes",
          blocks: [
            { list: [
              "Donner une force horizontale à l'appui simple. Il ne pousse que perpendiculairement à sa surface.",
              "Traiter q comme une force. C'est q · l qui est une force, et elle agit au milieu de la charge.",
              "Mesurer le bras de levier en biais. Ce qui compte, c'est la distance perpendiculaire à la droite d'action de la force.",
              "Oublier la vérification. Une deuxième somme de moments prend une minute.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Que veut dire une réaction négative ?", a: "La force va dans le sens contraire de celui que tu avais choisi. Cela arrive par exemple quand une charge en porte-à-faux soulève l'autre bout de la poutre." },
        { q: "Quelle est la différence entre une articulation et un appui simple ?", a: "L'articulation bloque deux directions, l'appui simple une seule. Cela fait trois inconnues, et l'équilibre donne trois équations." },
        { q: "Est-ce que cela marche avec trois appuis ?", a: "En général, non. Une poutre continue sur trois appuis est hyperstatique : l'équilibre ne suffit pas, il faut aussi étudier la déformation." },
        { q: "Puis-je utiliser ce calculateur pour une vraie construction ?", a: "Non. Il sert à apprendre. Une construction réelle doit être vérifiée par un professionnel selon les normes en vigueur." },
      ],
    },
    video: {
      title: "Transformer ton cours en vidéo explicative | TRED",
      description: "Ta question et ton cours deviennent une courte vidéo dessinée. Tu choisis la langue que tu écoutes et celle que tu lis.",
      h1: "Transforme ton cours en vidéo explicative",
      lead: "Tu poses une question sur ton cours. TRED te raconte la réponse dans une petite histoire dessinée, avec une voix et une fiche mémo.",
      sections: [
        {
          h2: "Une histoire plutôt qu'une diapo",
          blocks: [
            "Quand on te lit une diapo, tu décroches vite. Une histoire se retient mieux. Une vidéo TRED part donc d'une chose que tu connais, et t'emmène de là jusqu'à la formule.",
            { widget: "story" },
            "Une fiche mémo, sur le côté, rassemble les mots et les formules. Les citations de ton cours y sont notées avec leur page.",
          ],
        },
        {
          h2: "Comment créer ta vidéo",
          blocks: [
            { steps: [
              "Dépose le chapitre concerné.",
              "Pose ta question, par exemple : « Pourquoi serre-t-on les vis ? »",
              "Sous la réponse, clique sur « Expliquer en vidéo ».",
              "Choisis la langue que tu veux écouter et celle que tu veux lire.",
              "Enregistre la vidéo. Tu la retrouves sur ta page d'accueil.",
            ] },
          ],
        },
        {
          h2: "Écouter en français, lire en allemand",
          blocks: [
            "Tu étudies en Allemagne et tu réfléchis en français ? Écoute l'explication en français et lis les termes techniques en allemand, tels qu'ils seront écrits à l'examen.",
          ],
        },
        {
          h2: "Une bonne question donne une bonne vidéo",
          blocks: [
            { list: [
              "Demande un pourquoi : « Pourquoi le moment fléchissant est-il maximal au milieu ? »",
              "Garde une seule idée par vidéo, pas un chapitre entier.",
              "Dépose les pages concernées. Sans document adapté, TRED ne crée pas de vidéo.",
              "Fais ensuite un exercice. C'est là que tu sauras si tu as compris.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Combien de temps dure une vidéo ?", a: "C'est court. L'exemple sur les vis dure un peu plus d'une minute." },
        { q: "Puis-je montrer la vidéo dans un exposé ?", a: "Les vidéos TRED sont faites pour réviser. Si tu veux en montrer une, cite la source et vérifie que tu peux utiliser le contenu du cours." },
        { q: "Une vidéo peut-elle contenir une erreur ?", a: "Oui, c'est possible. Les citations de la fiche mémo portent leur numéro de page pour que tu puisses les relire dans ton cours." },
      ],
    },
    lernplan: {
      title: "Planning de révision : calcule le temps qu'il te faut | TRED",
      description: "Faire un planning de révision pour plusieurs examens : calculateur d'heures, exemple avec trois matières et règles qui tiennent même après un mauvais jour.",
      h1: "Ton planning de révision pour les examens",
      lead: "Trois examens en deux semaines et tu ne sais pas par où commencer ? Un planning répond à la question : je fais quoi aujourd'hui ?",
      sections: [
        {
          h2: "D'abord : de combien de temps as-tu vraiment besoin ?",
          blocks: [
            "Additionne les chapitres de toutes tes matières. Compte deux blocs par chapitre : un pour comprendre, un pour t'exercer. Un bloc dure 2 h 15.",
            { widget: "plan" },
          ],
        },
        {
          h2: "Exemple : trois examens",
          blocks: [
            { example: {
              title: "15 chapitres, 4 h 30 par jour",
              given: "Mécanique : 6 chapitres · Thermodynamique : 5 chapitres · Maths : 4 chapitres",
              lines: ["Deux blocs par chapitre :", "À deux blocs par jour :"],
              tex: [String.raw`15\cdot 2=30\ \text{blocs}=67{,}5\ \text{h}`, String.raw`30\div 2=15\ \text{jours de travail}`],
              result: "Avec le dimanche libre, cela fait deux semaines et demie. Avec quelques jours de marge, commence un peu plus de trois semaines avant.",
            } },
          ],
        },
        {
          h2: "Cinq règles pour tenir ton planning",
          blocks: [
            { steps: [
              "Commence par la matière la plus en retard, pas par ta préférée.",
              "Garde les deux jours avant un examen pour cette seule matière.",
              "Passe au moins la moitié du temps à faire des exercices.",
              "Laisse un jour libre par semaine. Il rattrape aussi ce qui a glissé.",
              "Finis la semaine par un exercice par matière, sans aide. Tu verras honnêtement où tu en es.",
            ] },
          ],
        },
        {
          h2: "TRED fait le planning à partir de tes cours",
          blocks: [
            "Dépose tes cours. TRED te propose les matières et les chapitres, tu donnes les dates d'examen et ton temps par jour. Quand tu coches un bloc, TRED recalcule la suite. Tu peux aussi mettre le planning dans le calendrier de ton téléphone.",
          ],
        },
      ],
      faq: [
        { q: "Quand faut-il commencer à réviser ?", a: "Cela dépend du nombre de chapitres. Le calculateur te donne les jours de travail. Compte-les à rebours depuis ton premier examen et ajoute quelques jours de marge." },
        { q: "Que faire si je suis en retard ?", a: "Coupe d'abord les résumés, pas les exercices. Prends les annales et travaille les sujets qui reviennent souvent." },
        { q: "Combien d'heures par jour ?", a: "Pour beaucoup de gens, quatre à cinq heures bien concentrées, c'est déjà beaucoup. Un petit planning que tu tiens vaut mieux qu'un grand abandonné au bout de trois jours." },
      ],
    },
  },
};
