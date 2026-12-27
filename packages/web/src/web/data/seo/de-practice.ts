import type { PracticePack } from "./types";

export const dePractice: PracticePack = {
  ui: {
    section: {
      title: "Schnittgrößen-Rechner",
      shear: "Querkraft Q",
      moment: "Biegemoment M",
      maxShear: "Größte Querkraft:",
      maxMoment: "Größtes Moment:",
      at: "bei",
      hint: "Ein positives Moment ist nach unten gezeichnet, also auf der Seite, die gezogen wird. Die größten Werte stehen als Betrag, das Vorzeichen siehst du in der Kurve.",
    },
    inertia: {
      title: "Rechner für Querschnitte",
      shape: "Querschnitt",
      shapes: { rect: "Rechteck", circle: "Kreis", pipe: "Rohr", triangle: "Dreieck", ibeam: "I-Profil" },
      dimensions: { b: "Breite", h: "Höhe", d: "Durchmesser (beim Rohr: innen)", D: "Außendurchmesser", B: "Flanschbreite", H: "Gesamthöhe", s: "Stegdicke", t: "Flanschdicke" },
      area: "Fläche A:",
      i: "Flächenträgheitsmoment I:",
      w: "Widerstandsmoment W:",
      invalid: "Prüfe die Maße: Alle Werte müssen größer als 0 sein, und innen muss es kleiner sein als außen.",
      hint: "Gerechnet um die waagerechte Achse durch den Schwerpunkt (gestrichelt). Rundungen am I-Profil sind nicht berücksichtigt, Tabellenwerte liegen deshalb etwas höher.",
    },
    exercise: { a: "Deine Kraft A", b: "Deine Kraft B", check: "Prüfen", right: "Richtig! Beide Kräfte stimmen.", wrong: "Noch nicht. Schau dir zuerst die Momente um A an.", empty: "Trag beide Kräfte als Zahl ein.", solution: "Lösung ansehen" },
  },
  topics: {
    aufgaben: {
      title: "Auflagerkräfte berechnen: 5 Aufgaben mit Lösungen | TRED",
      description: "Fünf Übungsaufgaben zu Auflagerkräften mit Lösungsweg: Einzelkraft, Streckenlast, Dreieckslast und Überstand. Trag dein Ergebnis ein und prüf es sofort.",
      h1: "Auflagerkräfte: 5 Aufgaben mit Lösungen",
      lead: "Rechne zuerst selbst, dann schau nach. Die Aufgaben werden Schritt für Schritt schwerer, und zu jeder gibt es den ganzen Lösungsweg.",
      sections: [
        {
          h2: "So gehst du jede Aufgabe an",
          blocks: [
            { steps: [
              "Ersetze eine Streckenlast durch ihre Resultierende und zeichne ein, wo sie angreift.",
              "Bilde die Momentensumme um A. So bleibt nur B unbekannt.",
              "Hol dir A aus der Summe der senkrechten Kräfte.",
              "Mach die Probe mit den Momenten um B.",
            ] },
            "Alle Lasten zeigen nach unten, die Auflagerkräfte nimmst du nach oben an. Waagerechte Kräfte gibt es hier nicht.",
          ],
        },
        {
          h2: "Zum Aufwärmen",
          blocks: [
            { exercise: {
              id: "force",
              title: "Aufgabe 1: eine Einzelkraft",
              given: "Ein Balken der Länge 5 m liegt an beiden Enden auf. Im Abstand von 2 m vom Lager A drückt F = 10 kN.",
              lines: ["Momente um A:", "Kräfte in senkrechter Richtung:"],
              result: "A = 6 kN, B = 4 kN. Die Last steht näher bei A, also trägt A mehr.",
            } },
            { exercise: {
              id: "two",
              title: "Aufgabe 2: zwei Einzelkräfte",
              given: "Der Balken ist 4 m lang. F₁ = 4 kN greift 1 m rechts von A an, F₂ = 8 kN greift 3 m rechts von A an.",
              lines: ["Momente um A, jede Kraft mit ihrem eigenen Hebelarm:", "Kräfte in senkrechter Richtung:"],
              result: "A = 5 kN, B = 7 kN.",
            } },
          ],
        },
        {
          h2: "Mit Streckenlast",
          blocks: [
            { exercise: {
              id: "mixed",
              title: "Aufgabe 3: Streckenlast und Einzelkraft",
              given: "Auf 6 m Länge liegt überall q = 3 kN/m. Dazu kommt F = 6 kN, 2 m rechts von A.",
              lines: ["Resultierende der Streckenlast, sie greift in der Mitte bei 3 m an:", "Momente um A:", "Kräfte in senkrechter Richtung:"],
              result: "A = 13 kN, B = 11 kN. Zusammen sind das 24 kN, genau so viel wie die Lasten.",
            } },
            { exercise: {
              id: "triangle",
              title: "Aufgabe 4: Dreieckslast",
              given: "Die Last wächst auf 6 m gleichmäßig von 0 bei A auf 4 kN/m bei B.",
              lines: ["Resultierende, also die Fläche des Dreiecks:", "Sie greift bei zwei Dritteln der Länge an, 4 m rechts von A:", "Kräfte in senkrechter Richtung:"],
              result: "A = 4 kN, B = 8 kN. Das Lager auf der dicken Seite trägt doppelt so viel.",
            } },
          ],
        },
        {
          h2: "Wenn der Balken übersteht",
          blocks: [
            { exercise: {
              id: "overhang",
              title: "Aufgabe 5: Last auf dem Überstand",
              given: "Der Balken ist 6 m lang. A sitzt am linken Ende, B 4 m rechts davon. Am freien rechten Ende drückt F = 6 kN.",
              lines: ["Momente um A:", "Kräfte in senkrechter Richtung:"],
              result: "A = −3 kN, B = 9 kN. Das Minus ist kein Rechenfehler: Der Balken will links abheben, und A muss ihn festhalten.",
            } },
            "Das kennst du vom Sprungbrett. Stehst du vorne, zieht es hinten an den Schrauben.",
          ],
        },
        {
          h2: "Weiter üben mit deinen eigenen Aufgaben",
          blocks: [
            "Lade das Übungsblatt aus deiner Vorlesung in TRED hoch. Für Aufgaben dieser Art rechnet ein Statik-Solver mit, und TRED fragt dich nach dem nächsten Schritt, bevor es ihn zeigt.",
          ],
        },
      ],
      faq: [
        { q: "Warum bilde ich die Momente um ein Lager?", a: "Weil die Kraft in diesem Lager dann keinen Hebelarm hat und aus der Gleichung fällt. Es bleibt eine Gleichung mit einer Unbekannten." },
        { q: "Was mache ich bei einer schrägen Kraft?", a: "Zerleg sie in einen waagerechten Teil F · cos α und einen senkrechten Teil F · sin α, wenn α zur Waagerechten gemessen ist. Den waagerechten Teil hält das Festlager." },
        { q: "Mein Ergebnis hat das falsche Vorzeichen. Und jetzt?", a: "Schreib neben die Skizze, welche Drehrichtung positiv ist, und geh die Terme einzeln durch. Oft hat nur ein Moment die falsche Richtung." },
      ],
    },
    schnittgroessen: {
      title: "Schnittgrößen-Rechner: Querkraft und Biegemoment | TRED",
      description: "Schnittgrößen am Balken online berechnen: Querkraft- und Momentenverlauf als Kurve, größtes Biegemoment, Beispiel mit Lösungsweg und typische Fehler.",
      h1: "Schnittgrößen berechnen und zeichnen",
      lead: "Wo ist der Balken am stärksten belastet? Gib deine Werte ein und sieh dir Querkraft und Biegemoment als Kurve an.",
      sections: [
        {
          h2: "Rechner für den Balken auf zwei Lagern",
          blocks: [
            "Eine Last, die es nicht gibt, setzt du auf 0. Verschieb die Kraft und beobachte, wie der Knick im Momentenverlauf mitwandert.",
            { widget: "section" },
          ],
        },
        {
          h2: "Was Schnittgrößen sind",
          blocks: [
            "Denk dir den Balken an einer Stelle durchgesägt. Damit das linke Stück nicht wegfliegt, müsstest du es an der Schnittfläche festhalten. Was deine Hand dort leisten muss, sind die Schnittgrößen.",
            { list: [
              "Die Querkraft Q verhindert, dass die beiden Hälften aneinander abrutschen.",
              "Das Biegemoment M verhindert, dass der Balken an der Stelle abknickt.",
              "Die Normalkraft N zieht oder drückt längs des Balkens. Bei rein senkrechten Lasten ist sie null.",
            ] },
          ],
        },
        {
          h2: "Beispiel Schritt für Schritt",
          blocks: [
            { example: {
              title: "Balken mit Einzelkraft",
              given: "Gegeben: l = 4 m, F = 6 kN, a = 1 m. Lagerkräfte: A = 4,5 kN, B = 1,5 kN",
              lines: ["Schnitt links von der Kraft:", "Moment direkt unter der Kraft:", "Schnitt rechts von der Kraft:", "Probe am Lager B, dort muss das Moment null sein:"],
              tex: [
                String.raw`Q=A=4{,}5\,\mathrm{kN}\qquad M(x)=4{,}5\,\mathrm{kN}\cdot x`,
                String.raw`M(1\,\mathrm{m})=4{,}5\,\mathrm{kNm}`,
                String.raw`Q=A-F=-1{,}5\,\mathrm{kN}`,
                String.raw`4{,}5\,\mathrm{kN}\cdot 4\,\mathrm{m}-6\,\mathrm{kN}\cdot 3\,\mathrm{m}=0`,
              ],
              result: "Das größte Moment ist 4,5 kNm und sitzt genau unter der Kraft.",
            } },
          ],
        },
        {
          h2: "Drei Regeln, mit denen du jede Kurve prüfst",
          blocks: [
            { tex: String.raw`\frac{\mathrm{d}M}{\mathrm{d}x}=Q\qquad \frac{\mathrm{d}Q}{\mathrm{d}x}=-q` },
            { list: [
              "Wo eine Einzelkraft angreift, springt Q um genau diese Kraft, und M bekommt einen Knick.",
              "Unter einer konstanten Streckenlast fällt Q als schräge Gerade, und M ist eine Parabel.",
              "Wo Q durch null geht, hat M einen Höchst- oder Tiefstwert.",
            ] },
          ],
        },
        {
          h2: "Typische Fehler",
          blocks: [
            { list: [
              "Die Lagerkräfte sind falsch. Dann stimmt auch keine Schnittgröße, also zuerst die Probe machen.",
              "Die Streckenlast wird ganz eingesetzt, obwohl der Schnitt nur einen Teil davon enthält.",
              "Das Vorzeichen wechselt zwischen linkem und rechtem Schnittufer. Leg eine Seite fest und bleib dabei.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Warum wird das Moment nach unten gezeichnet?", a: "In Deutschland trägt man es meist auf der gezogenen Seite des Balkens an. Bei einem Balken, der nach unten durchhängt, ist das die Unterseite." },
        { q: "Welche Schnittgröße brauche ich für die Biegespannung?", a: "Das Biegemoment. Die größte Spannung am Rand ist σ = M / W. Das Widerstandsmoment W hängt nur vom Querschnitt ab." },
        { q: "Kann der Rechner auch Kragträger?", a: "Nein, er rechnet nur den Balken auf zwei Lagern. Für andere Systeme kannst du deine Aufgabe in TRED hochladen." },
        { q: "Darf ich damit ein echtes Bauteil auslegen?", a: "Nein. Der Rechner ist zum Lernen gedacht. Reale Bauteile muss eine Fachperson nach den geltenden Normen nachweisen." },
      ],
    },
    traegheitsmoment: {
      title: "Flächenträgheitsmoment berechnen: Rechner, Formeln | TRED",
      description: "Flächenträgheitsmoment und Widerstandsmoment für Rechteck, Kreis, Rohr, Dreieck und I-Profil online berechnen. Mit Formeln, Beispiel und Satz von Steiner.",
      h1: "Flächenträgheitsmoment berechnen",
      lead: "Ein Brett biegt sich flach viel leichter durch als hochkant. Das Flächenträgheitsmoment sagt dir, um wie viel.",
      sections: [
        {
          h2: "Rechner für fünf Querschnitte",
          blocks: ["Wähl die Form und gib die Maße in Millimetern ein. Die passende Formel steht gleich darunter.", { widget: "inertia" }],
        },
        {
          h2: "Die Idee: Material weit weg von der Mitte",
          blocks: [
            "Halte ein Lineal flach und drück darauf: Es biegt sich sofort. Dreh es hochkant, und es gibt kaum nach. Das Material ist dasselbe, es liegt nur weiter von der Mitte entfernt.",
            "Deshalb zählt die Höhe in der dritten Potenz. Doppelte Höhe bedeutet achtfaches Flächenträgheitsmoment. Aus demselben Grund haben Stahlträger ihre dicken Flansche ganz oben und ganz unten.",
          ],
        },
        {
          h2: "Beispiel: flach oder hochkant?",
          blocks: [
            { example: {
              title: "Rechteck 40 mm × 60 mm",
              given: "Gesucht: I für beide Lagen",
              lines: ["Hochkant, also b = 40 mm und h = 60 mm:", "Flach, also b = 60 mm und h = 40 mm:"],
              tex: [
                String.raw`\begin{aligned}I&=\frac{40\cdot 60^3}{12}\,\mathrm{mm^4}\\[4pt]&=720\,000\,\mathrm{mm^4}=72\,\mathrm{cm^4}\end{aligned}`,
                String.raw`\begin{aligned}I&=\frac{60\cdot 40^3}{12}\,\mathrm{mm^4}\\[4pt]&=320\,000\,\mathrm{mm^4}=32\,\mathrm{cm^4}\end{aligned}`,
              ],
              result: "Hochkant ist der Balken 2,25-mal so steif wie flach, bei gleichem Gewicht.",
            } },
          ],
        },
        {
          h2: "Zusammengesetzte Querschnitte: der Satz von Steiner",
          blocks: [
            "Liegt eine Teilfläche nicht auf der gemeinsamen Schwerachse, kommt der Steiner-Anteil dazu. Dabei ist a der Abstand zwischen dem Schwerpunkt der Teilfläche und der gemeinsamen Achse.",
            { tex: String.raw`I=\sum\left(I_i+A_i\,a_i^2\right)` },
            { steps: ["Zerleg den Querschnitt in Rechtecke, Kreise und Dreiecke.", "Bestimm den gemeinsamen Schwerpunkt.", "Rechne für jede Teilfläche das eigene I und den Steiner-Anteil.", "Addiere alles. Löcher ziehst du ab."] },
          ],
        },
        {
          h2: "Typische Fehler",
          blocks: [
            { list: [
              "Breite und Höhe sind vertauscht. Die Höhe steht immer senkrecht zur Biegeachse.",
              "Die Einheit ist falsch umgerechnet: 1 cm⁴ sind 10 000 mm⁴, nicht 10.",
              "Widerstandsmomente werden addiert. Das geht nicht: Erst das gesamte I bilden, dann durch den Randabstand teilen.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Was ist der Unterschied zum Massenträgheitsmoment?", a: "Das Flächenträgheitsmoment beschreibt, wie steif ein Querschnitt gegen Biegung ist, zum Beispiel in cm⁴. Das Massenträgheitsmoment beschreibt, wie schwer sich ein Körper in Drehung versetzen lässt, in kg · m²." },
        { q: "Wozu brauche ich das Widerstandsmoment?", a: "Für die Spannung: σ = M / W. Das Flächenträgheitsmoment brauchst du für die Durchbiegung." },
        { q: "Welches I gilt für Torsion?", a: "Bei Kreis und Rohr das polare Flächenträgheitsmoment, das doppelt so groß ist wie I. Für andere Formen gilt ein eigenes Torsionsträgheitsmoment." },
      ],
    },
    karteikarten: {
      title: "Karteikarten aus PDF erstellen mit KI, kostenlos | TRED",
      description: "Aus deinem Skript als PDF werden mit KI Karteikarten, die du gleich lernst. So klappt es, daran erkennst du gute Karten. In der Beta kostenlos.",
      h1: "Aus deinem PDF werden Karteikarten",
      lead: "Karten schreiben kostet einen ganzen Nachmittag. TRED liest dein Kapitel und schlägt dir die ersten zwölf vor, damit du gleich mit dem Lernen anfängst.",
      sections: [
        {
          h2: "So geht es",
          blocks: [
            { steps: [
              "Leg ein kostenloses Konto an und lade dein PDF hoch. Word, PowerPoint und Fotos gehen auch.",
              "Öffne „Meine Karten“ und wähl das Dokument.",
              "TRED schreibt bis zu zwölf Karten zu Begriffen, Formeln und Verfahren.",
              "Lern sie gleich. Eine Karte, die dir nicht gefällt, löschst du.",
            ] },
            "Lade lieber einzelne Kapitel hoch als das ganze Skript. Aus einem sehr langen Dokument liest TRED für die Karten nur Auszüge.",
          ],
        },
        {
          h2: "Woran du eine gute Karte erkennst",
          blocks: [
            "Eine gute Karte fragt genau eine Sache. Du weißt sofort, ob deine Antwort stimmt. Tipp auf eine Frage, um sie umzudrehen.",
            { cards: [
              { q: "Warum fällt die Kraft A weg, wenn du die Momente um A bildest?", a: "Ihr Hebelarm ist null." },
              { q: "Was passiert mit I, wenn du die Höhe eines Rechtecks verdoppelst?", a: "Es wird achtmal so groß, weil h in der dritten Potenz steht." },
              { q: "Wo greift die Resultierende einer Dreieckslast an?", a: "Bei einem Drittel der Länge, gemessen von der hohen Seite." },
              { q: "Schlechte Karte: „Erkläre die Statik.“ Was stimmt nicht?", a: "Die Frage ist zu groß. Du merkst nie, ob du sie wirklich beantwortet hast." },
            ] },
          ],
        },
        {
          h2: "Lernen, kurz bevor du es vergisst",
          blocks: [
            "Nach jeder Karte sagst du, wie es lief: „Nochmal“, „Schwer“, „Gut“ oder „Leicht“. Eine Karte, die du nicht wusstest, kommt am nächsten Tag wieder. Eine leichte meldet sich erst viel später.",
            "So wiederholst du jeden Tag nur das, was dran ist. Zehn Minuten in der Bahn reichen oft schon.",
          ],
        },
        {
          h2: "Was du selbst prüfen solltest",
          blocks: ["Eine KI kann eine Formel falsch lesen, vor allem aus einem schlechten Scan. Vergleich neue Karten deshalb einmal mit deinem Skript, bevor du sie auswendig lernst. Dabei lernst du schon die Hälfte."],
        },
      ],
      faq: [
        { q: "Ist das wirklich kostenlos?", a: "Während der Beta ja, und du brauchst keine Zahlungsdaten. Die KI-Funktionen haben ein begrenztes Kontingent. Das Wiederholen deiner Karten verbraucht nichts davon." },
        { q: "Wie viele Karten bekomme ich aus einem PDF?", a: "Bis zu zwölf pro Durchgang. Startest du noch einmal, lässt TRED Fragen weg, die du schon hast." },
        { q: "Kann ich eigene Karten schreiben?", a: "Ja. Du kannst auch aus einer Erklärung im Chat Karten machen lassen." },
      ],
    },
    zusammenfassen: {
      title: "Skript zusammenfassen mit KI: so lernst du dabei | TRED",
      description: "Uni-Skript mit KI zusammenfassen: Spickzettel mit Seitenzahlen, Formelsammlung als PDF und vier Fragen, mit denen du ein Kapitel wirklich verstehst.",
      h1: "Fass dein Skript mit KI zusammen",
      lead: "120 Folien, und die Klausur ist nächste Woche. TRED holt das Wichtigste heraus und sagt dir, auf welcher Seite es steht.",
      sections: [
        {
          h2: "Drei Wege zur Zusammenfassung",
          blocks: [
            { list: [
              "Spickzettel: die drei schwierigsten Konzepte und die drei wichtigsten Formeln aus deinem Dokument, jeweils mit Seitenzahl.",
              "Formelsammlung: die Formeln eines Fachs auf wenigen Seiten, die du als PDF speicherst.",
              "Frage im Chat: „Fass mir Kapitel 3 zusammen“ oder „Welche Formeln brauche ich für die Klausur?“",
            ] },
            "Lade dafür dein Skript als PDF, Word oder PowerPoint hoch. Mit einem einzelnen Kapitel wird das Ergebnis genauer als mit dem ganzen Semester.",
          ],
        },
        {
          h2: "Warum Lesen allein nicht reicht",
          blocks: ["Eine fertige Zusammenfassung fühlt sich gut an: Alles klingt bekannt. In der Klausur merkst du dann, dass Wiedererkennen etwas anderes ist als Können. Nimm die Zusammenfassung deshalb als Start und nicht als Ziel."],
        },
        {
          h2: "Vier Fragen pro Kapitel",
          blocks: [
            { steps: [
              "Welches Problem löst dieses Kapitel?",
              "Welche Formel brauche ich dafür, und was bedeutet jedes Zeichen?",
              "Wie sieht eine typische Aufgabe aus?",
              "Welchen Fehler mache ich dabei leicht?",
            ] },
            "Kannst du alle vier ohne Skript beantworten, hast du das Kapitel verstanden.",
          ],
        },
        {
          h2: "Beispiel: ein Kapitel auf einem Zettel",
          blocks: [
            { example: {
              title: "Biegung gerader Balken",
              given: "Problem: Hält der Balken, oder ist die Spannung zu groß?",
              lines: ["Formel für die größte Spannung am Rand. M ist das Biegemoment, W das Widerstandsmoment:", "Typische Aufgabe: M = 4,5 kNm, Rechteck 40 mm × 60 mm, also W = 24 cm³:"],
              tex: [String.raw`\sigma_{\max}=\frac{M}{W}`, String.raw`\begin{aligned}\sigma_{\max}&=\frac{4\,500\,000\,\mathrm{Nmm}}{24\,000\,\mathrm{mm^3}}\\[4pt]&=187{,}5\,\tfrac{\mathrm{N}}{\mathrm{mm^2}}\end{aligned}`],
              result: "Leichter Fehler: kNm nicht in Nmm umrechnen. 1 kNm sind 1 000 000 Nmm.",
            } },
          ],
        },
        {
          h2: "Danach: abfragen lassen",
          blocks: ["Mach aus dem Kapitel gleich Karteikarten oder lass dir im Chat eine Aufgabe dazu geben. So merkst du schnell, was noch fehlt, solange du noch Zeit hast."],
        },
      ],
      faq: [
        { q: "Kann die KI etwas Wichtiges übersehen?", a: "Ja. Eine Zusammenfassung lässt immer etwas weg. Vergleich sie mit der Gliederung deiner Vorlesung und mit alten Klausuren." },
        { q: "Kostet das etwas?", a: "Während der Beta ist der Zugang kostenlos. Du kannst drei Spickzettel am Tag erstellen, und die KI-Funktionen haben ein begrenztes Kontingent." },
        { q: "Darf ich das Skript meiner Professorin hochladen?", a: "Kläre das im Zweifel mit ihr. Bei deinen eigenen Mitschriften stellt sich die Frage nicht." },
      ],
    },
  },
};
