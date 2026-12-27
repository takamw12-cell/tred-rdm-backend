import { dePractice } from "./de-practice";
import type { TopicPack } from "./types";

export const de: TopicPack = {
  ui: {
    ...dePractice.ui,
    cta: "Kostenlos testen",
    note: "Beta: Der Zugang ist kostenlos. Keine Zahlungsdaten nötig.",
    faqTitle: "Häufige Fragen",
    moreTitle: "Das könnte dir auch helfen",
    closing: "Lade ein Kapitel hoch und stell die Frage, an der du gerade hängst.",
    storyAlt: "Szene aus einem TRED-Video: Zwei gezeichnete Figuren stehen neben einem riesigen Burger, den ein Gummiband zusammenhält.",
    storyCaption: "Szene aus einem TRED-Video zur Frage „Warum zieht man Schrauben an?“: Das Gummiband presst den Burger zusammen wie die Schraube zwei Bauteile.",
    beam: {
      title: "Lagerkräfte-Rechner",
      length: "Länge l",
      force: "Kraft F",
      position: "Abstand a der Kraft von A",
      load: "Streckenlast q",
      reactionA: "Lager A:",
      reactionB: "Lager B:",
      invalid: "Prüfe die Werte: l muss größer als 0 sein, a liegt zwischen 0 und l.",
      drawing: "Balken auf zwei Lagern A und B mit einer Einzelkraft F und einer Streckenlast q",
    },
    plan: {
      title: "Wie viel Zeit brauchst du?",
      chapters: "Kapitel in allen Fächern zusammen",
      perDay: "Lernzeit pro Tag",
      result: "Rund {h} Stunden, verteilt auf {d} Lerntage.",
      hint: "Gerechnet mit zwei Blöcken zu 2 h 15 pro Kapitel. Freie Tage und Puffer kommen dazu.",
      blocks: ["2 h 15 (ein Block)", "4 h 30 (zwei Blöcke)", "6 h 45 (drei Blöcke)"],
    },
  },
  topics: {
    ...dePractice.topics,
    studium: {
      title: "KI-Tutor fürs Studium: lernen mit deinem Skript | TRED",
      description: "Ein KI-Tutor, der mit deinen eigenen Unterlagen arbeitet: Erklärungen an der Tafel, Karteikarten, Lernplan und kurze Videos. In der Beta kostenlos.",
      h1: "Ein KI-Tutor, der dein Skript kennt",
      lead: "Du sitzt vor Folie 47 und verstehst den Schritt nicht. TRED liest dein Skript, erklärt dir genau diese Stelle und fragt nach, ob es angekommen ist.",
      sections: [
        {
          h2: "Was ein KI-Tutor können sollte",
          blocks: [
            "Eine fertige Lösung hilft dir in der Klausur wenig. Dort sitzt du allein vor dem Blatt. Ein guter Tutor bringt dich deshalb dazu, den nächsten Schritt selbst zu finden.",
            { list: [
              "Er arbeitet mit deinem Skript, damit Zeichen, Formeln und Begriffe zu deiner Vorlesung passen.",
              "Er zeigt dir, auf welcher Seite du nachlesen kannst.",
              "Er stellt Rückfragen, statt nur Text zu liefern.",
              "Er sagt es, wenn deine Unterlagen zu einer Frage nichts hergeben.",
            ] },
          ],
        },
        {
          h2: "So lernst du mit TRED",
          blocks: [
            { steps: [
              "Lade dein Skript, deine Folien oder alte Klausuren hoch.",
              "Schreib, wo du hängst. Ein halber Satz reicht.",
              "TRED entwickelt die Erklärung Schritt für Schritt an der Tafel und fragt dich zwischendurch.",
              "Mach aus dem Kapitel Karteikarten. Was du nicht wusstest, kommt am nächsten Tag wieder.",
            ] },
            "Wenn du selbst gerechnet hast und trotzdem nicht weiterkommst, kannst du die Lösung verlangen. TRED geht sie dann mit dir Schritt für Schritt durch.",
          ],
        },
        {
          h2: "Wenn Lesen nicht reicht: ein kurzes Video",
          blocks: [
            "Manche Ideen versteht man erst mit einem Bild. Aus einer Frage kann TRED eine kleine gezeichnete Geschichte machen. Die Sprache zum Hören und die Sprache zum Lesen wählst du getrennt.",
            { widget: "story" },
          ],
        },
        {
          h2: "Wo du selbst hinschauen musst",
          blocks: [
            "Auch ein KI-Tutor macht Fehler. Vergleiche wichtige Ergebnisse mit deinem Skript und rechne die Aufgaben am Ende allein, ohne Hilfe. Kläre außerdem, ob du fremde Unterlagen hochladen darfst. Bei deinen eigenen Mitschriften stellt sich die Frage nicht.",
          ],
        },
      ],
      faq: [
        { q: "Für welche Fächer ist TRED gedacht?", a: "Am stärksten ist TRED in den Ingenieurfächern, weil dort eigene Rechenprogramme die Zahlen liefern. Mit deinen Unterlagen lernst du aber auch Jura, Medizin oder Wirtschaft." },
        { q: "Kostet TRED etwas?", a: "Während der Beta ist der Zugang kostenlos und du brauchst keine Zahlungsdaten. Aufwendige Funktionen wie Videos verbrauchen ein begrenztes Guthaben." },
        { q: "In welchen Sprachen antwortet TRED?", a: "In zwölf Sprachen, zum Beispiel Deutsch, Englisch, Französisch, Spanisch und Arabisch. Dein Skript kann dabei auf Deutsch bleiben." },
      ],
    },
    ingenieur: {
      title: "KI-Tutor fürs Ingenieurstudium: Rechnen mit Solver | TRED",
      description: "KI-Tutor für Mechanik, Elektrotechnik, Thermodynamik und Mathe. Rechenprogramme liefern die Zahlen, die Tafel zeigt den Weg. Mit durchgerechnetem Beispiel.",
      h1: "KI-Tutor fürs Ingenieurstudium",
      lead: "In den Ingenieurfächern entscheidet oft ein Vorzeichen. Darum trennt TRED zwei Aufgaben: Das Sprachmodell erklärt, ein Rechenprogramm rechnet.",
      sections: [
        {
          h2: "Warum Sprachmodelle sich verrechnen",
          blocks: [
            "Ein Sprachmodell setzt Wörter fort, die gut zusammenpassen. Bei einer Erklärung funktioniert das oft gut. Bei einem Gleichungssystem mit fünf Unbekannten kann das Ergebnis richtig aussehen und trotzdem falsch sein.",
            "TRED gibt solche Rechnungen deshalb an ein Rechenprogramm weiter, einen Solver. Bei gleichen Eingaben liefert er immer dasselbe Ergebnis. Was du weiter prüfen solltest: ob die Aufgabe richtig abgelesen wurde.",
          ],
        },
        {
          h2: "Ein Beispiel aus der Elektrotechnik",
          blocks: [
            { example: {
              title: "Spannungsteiler",
              given: "Gegeben: U = 12 V, R₁ = 100 Ω, R₂ = 200 Ω in Reihe",
              lines: ["Durch beide Widerstände fließt derselbe Strom:", "Am zweiten Widerstand fällt ab:"],
              tex: [String.raw`I=\frac{U}{R_1+R_2}=\frac{12\,\mathrm{V}}{300\,\Omega}=40\,\mathrm{mA}`, String.raw`U_2=I\cdot R_2=40\,\mathrm{mA}\cdot 200\,\Omega=8\,\mathrm{V}`],
              result: "Probe: U₁ = 4 V, und 4 V + 8 V = 12 V.",
            } },
            "Die Probe am Ende ist kein Schmuck. Wer sie sich angewöhnt, findet die meisten Rechenfehler noch in der Klausur.",
          ],
        },
        {
          h2: "Welche Fächer einen Solver haben",
          blocks: [
            { list: [
              "Technische Mechanik: Lagerkräfte und Schnittgrößen",
              "Elektrotechnik: Gleich- und Wechselstromnetze",
              "Thermodynamik: Zustandsänderungen idealer Gase",
              "Mathematik: Ableitungen, Integrale, Gleichungssysteme",
            ] },
            "Für andere Themen stützt sich TRED auf dein Skript und auf anerkannte Quellen. Gibt es für ein Fach keinen Solver, sagt TRED das.",
          ],
        },
        {
          h2: "So wird aus Zuschauen Können",
          blocks: [
            { steps: [
              "Geh eine Aufgabe aus der Übung mit TRED durch.",
              "Schließ TRED und rechne dieselbe Aufgabe allein auf Papier.",
              "Lass dir eine ähnliche Aufgabe mit anderen Zahlen geben.",
              "Rechne kurz vor der Prüfung eine alte Klausur auf Zeit.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Kann ich eine Aufgabe fotografieren?", a: "Ja. TRED liest das Foto und zeigt dir, was es erkannt hat. Kontrolliere bei Skizzen die abgelesenen Werte, bevor ihr rechnet." },
        { q: "Hilft TRED auch im ersten Semester?", a: "Ja. Du kannst jederzeit nach einem einfacheren Schritt oder einem Vergleich aus dem Alltag fragen." },
        { q: "Darf ich damit Hausübungen abgeben?", a: "Das regelt deine Hochschule. TRED ist zum Lernen gedacht: Die Abgabe sollte deine eigene Arbeit sein." },
      ],
    },
    mechanik: {
      title: "Technische Mechanik mit KI lernen: TM1 und TM2 | TRED",
      description: "Technische Mechanik verstehen: Freischneiden, Gleichgewicht, Schnittgrößen. Mit durchgerechnetem Kragträger, typischen Fehlern und einem KI-Tutor zum Üben.",
      h1: "Technische Mechanik lernen, Schritt für Schritt",
      lead: "Fast jede Aufgabe in TM1 beginnt gleich: freischneiden, Gleichgewicht aufstellen, auflösen. Wer diese drei Schritte sicher kann, hat den schwersten Teil geschafft.",
      sections: [
        {
          h2: "Der Weg durch jede Statikaufgabe",
          blocks: [
            { steps: [
              "Freischneiden: Nimm die Lager weg und zeichne dafür die Kräfte ein, die sie ausüben.",
              "Vorzeichen festlegen: Schreib neben die Skizze, welche Richtung positiv ist.",
              "Gleichgewicht aufstellen: zwei Kräftesummen und eine Momentensumme.",
              "Bezugspunkt klug wählen: am besten dort, wo die meisten unbekannten Kräfte angreifen.",
              "Probe rechnen: die Momentensumme um einen zweiten Punkt.",
            ] },
            { tex: String.raw`\sum F_x=0\qquad \sum F_y=0\qquad \sum M=0` },
          ],
        },
        {
          h2: "Beispiel: der Kragträger",
          blocks: [
            { example: {
              title: "Kragträger mit Einzelkraft",
              given: "Gegeben: l = 2 m, F = 3 kN nach unten am freien Ende",
              lines: ["Kräfte in senkrechter Richtung:", "Momente um die Einspannung A:"],
              tex: [String.raw`A_y-F=0\;\Rightarrow\;A_y=3\,\mathrm{kN}`, String.raw`M_A-F\cdot l=0\;\Rightarrow\;M_A=3\,\mathrm{kN}\cdot 2\,\mathrm{m}=6\,\mathrm{kNm}`],
              result: "Das größte Biegemoment sitzt an der Einspannung. Dort versagt der Träger zuerst.",
            } },
            "Du kannst das mit einem Lineal nachfühlen. Halte es an der Tischkante fest und drück auf das freie Ende: Es biegt sich direkt an deiner Hand am stärksten.",
          ],
        },
        {
          h2: "Drei Fehler, die Punkte kosten",
          blocks: [
            { list: [
              "Das Einspannmoment fehlt im Freikörperbild. Eine feste Einspannung hält drei Dinge: zwei Kräfte und ein Moment.",
              "Die Streckenlast wird falsch ersetzt. Ihre Resultierende greift im Schwerpunkt der Lastfläche an, bei einer Dreieckslast also nicht in der Mitte.",
              "Das Vorzeichen wechselt mitten in der Rechnung. Ein negatives Ergebnis ist erlaubt: Die Kraft zeigt dann entgegen deiner Annahme.",
            ] },
          ],
        },
        {
          h2: "Wie TRED dir dabei hilft",
          blocks: [
            "Du lädst dein TM-Skript hoch und stellst deine Frage. TRED zeichnet die Skizze an die Tafel, ein Statik-Solver berechnet Lagerkräfte und Schnittgrößen, und du bekommst Rückfragen zu den Schritten dazwischen. So übst du mit den Bezeichnungen aus deiner Vorlesung.",
          ],
        },
      ],
      faq: [
        { q: "Was ist der Unterschied zwischen TM1 und TM2?", a: "TM1 behandelt meist die Statik, also Körper in Ruhe. In TM2 geht es um Festigkeitslehre: Spannungen, Dehnungen und Verformungen. Die genaue Aufteilung hängt von deiner Hochschule ab." },
        { q: "Was sind Schnittgrößen?", a: "Normalkraft, Querkraft und Biegemoment. Sie beschreiben, was im Inneren eines Balkens an einer gedachten Schnittstelle übertragen wird." },
        { q: "Wie übe ich am besten für die TM-Klausur?", a: "Rechne viele Aufgaben allein und zu Ende. Lies die Musterlösung erst, wenn du selbst ein Ergebnis hast oder genau sagen kannst, wo du hängst." },
      ],
    },
    lagerkraefte: {
      title: "Lagerkräfte berechnen: Rechner, Formel, Beispiel | TRED",
      description: "Lagerkräfte am Balken auf zwei Stützen berechnen: Online-Rechner für Einzelkraft und Streckenlast, Formeln, Beispiel mit Probe und typische Fehler.",
      h1: "Lagerkräfte berechnen",
      lead: "Ein Balken liegt auf zwei Lagern und trägt eine Last. Wie viel trägt jedes Lager? Hier findest du den Rechner und den Weg dahinter.",
      sections: [
        {
          h2: "Rechner für den Balken auf zwei Lagern",
          blocks: [
            "Trag deine Werte ein. Eine Last, die es nicht gibt, setzt du auf 0. Die Kräfte zeigen nach unten, die Lagerkräfte nach oben.",
            { widget: "beam" },
          ],
        },
        {
          h2: "Die Idee: eine Wippe im Gleichgewicht",
          blocks: [
            "Stell dir vor, zwei Freunde tragen ein Brett, auf dem ein Kasten Wasser steht. Steht der Kasten nah bei dir, trägst du mehr. Genau das berechnest du: Das Lager, das näher an der Last liegt, bekommt den größeren Anteil.",
          ],
        },
        {
          h2: "Die Formeln",
          blocks: [
            "Für eine Einzelkraft F im Abstand a vom Lager A und eine Streckenlast q über die ganze Länge l gilt:",
            { tex: String.raw`B=\frac{F\,a}{l}+\frac{q\,l}{2}` },
            { tex: String.raw`A=\frac{F\,(l-a)}{l}+\frac{q\,l}{2}` },
            "Du musst sie nicht auswendig lernen. Beide folgen aus der Momentensumme um ein Lager.",
          ],
        },
        {
          h2: "Beispiel Schritt für Schritt",
          blocks: [
            { example: {
              title: "Balken mit Einzelkraft",
              given: "Gegeben: l = 4 m, F = 6 kN, a = 1 m",
              lines: ["Momente um A. Die Kraft A fällt heraus, weil ihr Hebelarm null ist:", "Kräfte in senkrechter Richtung:", "Probe mit den Momenten um B:"],
              tex: [
                String.raw`B\cdot 4\,\mathrm{m}-6\,\mathrm{kN}\cdot 1\,\mathrm{m}=0\;\Rightarrow\;B=1{,}5\,\mathrm{kN}`,
                String.raw`A+B-F=0\;\Rightarrow\;A=4{,}5\,\mathrm{kN}`,
                String.raw`6\,\mathrm{kN}\cdot 3\,\mathrm{m}-4{,}5\,\mathrm{kN}\cdot 4\,\mathrm{m}=0`,
              ],
              result: "A = 4,5 kN und B = 1,5 kN. Das nähere Lager A trägt drei Viertel der Last.",
            } },
          ],
        },
        {
          h2: "Typische Fehler",
          blocks: [
            { list: [
              "Das Loslager bekommt eine waagerechte Kraft. Es kann aber nur senkrecht zur Bahn halten.",
              "Die Streckenlast q wird wie eine Kraft behandelt. Erst q · l ist eine Kraft, und sie greift in der Mitte der Last an.",
              "Der Hebelarm wird schräg gemessen. Es zählt der senkrechte Abstand zur Wirkungslinie der Kraft.",
              "Die Probe fehlt. Eine zweite Momentensumme dauert eine Minute.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Was bedeutet eine negative Lagerkraft?", a: "Die Kraft zeigt entgegen der Richtung, die du angenommen hast. Das passiert zum Beispiel, wenn eine Last auf einem Überstand den Balken am anderen Ende anhebt." },
        { q: "Heißt es Lagerkraft oder Auflagerkraft?", a: "Beide Wörter meinen dasselbe, ebenso Lagerreaktion. Im Bauwesen sagt man häufiger Auflagerkraft." },
        { q: "Funktioniert das auch bei drei Lagern?", a: "Meist nicht. Ein durchgehender Balken auf drei Lagern ist statisch unbestimmt: Das Gleichgewicht allein reicht nicht, du brauchst zusätzlich die Verformung." },
        { q: "Darf ich den Rechner für ein echtes Bauteil nutzen?", a: "Nein. Er ist zum Lernen gedacht. Reale Konstruktionen muss eine Fachperson nach den geltenden Normen nachweisen." },
      ],
    },
    video: {
      title: "Erklärvideo aus dem Skript erstellen, für dein Studium | TRED",
      description: "Aus deiner Frage und deinem Skript entsteht ein kurzes gezeichnetes Erklärvideo. Du wählst, in welcher Sprache du hörst und in welcher du liest.",
      h1: "Mach aus deinem Skript ein Erklärvideo",
      lead: "Du stellst eine Frage zu deiner Vorlesung. TRED erzählt dir die Antwort als kleine gezeichnete Geschichte, mit Stimme und Merkzettel.",
      sections: [
        {
          h2: "Eine Geschichte statt einer Folie",
          blocks: [
            "Wer eine Folie vorgelesen bekommt, schaltet schnell ab. Eine Geschichte bleibt eher hängen. Deshalb beginnt ein TRED-Video mit etwas, das du kennst, und führt von dort zur Formel.",
            { widget: "story" },
            "Ein Merkzettel am Rand sammelt die Begriffe und Formeln. Zitate aus deinem Skript stehen dort mit der Seitenzahl.",
          ],
        },
        {
          h2: "So entsteht dein Video",
          blocks: [
            { steps: [
              "Lade das passende Kapitel hoch.",
              "Stell deine Frage, zum Beispiel: „Warum zieht man Schrauben an?“",
              "Klick unter der Antwort auf „Als Video erklären“.",
              "Wähle, in welcher Sprache du hören und in welcher du lesen möchtest.",
              "Speichere das Video. Du findest es auf deiner Startseite wieder.",
            ] },
          ],
        },
        {
          h2: "Hören in deiner Sprache, lesen auf Deutsch",
          blocks: [
            "Du studierst in Deutschland, denkst aber in einer anderen Sprache? Dann hör dir die Erklärung zum Beispiel auf Französisch an und lies die Fachbegriffe auf Deutsch, so wie sie in der Klausur stehen.",
          ],
        },
        {
          h2: "Gute Fragen für ein gutes Video",
          blocks: [
            { list: [
              "Frag nach einem Warum: „Warum ist das Biegemoment in der Mitte am größten?“",
              "Nimm eine einzige Idee pro Video, kein ganzes Kapitel.",
              "Lade die Seiten hoch, um die es geht. Ohne passende Unterlagen erstellt TRED kein Video.",
              "Rechne danach eine Aufgabe dazu. Erst dann weißt du, ob du es verstanden hast.",
            ] },
          ],
        },
      ],
      faq: [
        { q: "Wie lang ist ein Video?", a: "Kurz. Das Beispiel mit den Schrauben dauert etwas mehr als eine Minute." },
        { q: "Kann ich das Video im Referat zeigen?", a: "TRED-Videos sind zum Lernen gemacht. Wenn du eines zeigen möchtest, nenne die Quelle und prüfe, ob du die Inhalte aus dem Skript verwenden darfst." },
        { q: "Kann ein Video Fehler enthalten?", a: "Ja, das ist möglich. Darum stehen Zitate mit Seitenzahl auf dem Merkzettel: So kannst du sie in deinem Skript nachlesen." },
      ],
    },
    lernplan: {
      title: "Lernplan erstellen mit KI für die Klausurenphase | TRED",
      description: "Kostenlos einen Lernplan für mehrere Klausuren erstellen: Rechner für Lernstunden, Beispiel mit drei Fächern und Regeln, die auch nach einem schlechten Tag halten.",
      h1: "Lernplan für die Klausurenphase",
      lead: "Drei Klausuren in zwei Wochen und kein Anfang in Sicht? Ein Plan nimmt dir die Frage ab, was heute dran ist.",
      sections: [
        {
          h2: "Zuerst: Wie viel Zeit brauchst du wirklich?",
          blocks: [
            "Zähl die Kapitel aller Fächer zusammen. Rechne pro Kapitel mit zwei Blöcken: einem zum Verstehen und einem zum Üben. Ein Block dauert 2 h 15.",
            { widget: "plan" },
          ],
        },
        {
          h2: "Beispiel: drei Klausuren",
          blocks: [
            { example: {
              title: "15 Kapitel, 4 h 30 am Tag",
              given: "Mechanik: 6 Kapitel · Thermodynamik: 5 Kapitel · Mathe: 4 Kapitel",
              lines: ["Zwei Blöcke pro Kapitel:", "Bei zwei Blöcken am Tag:"],
              tex: [String.raw`15\cdot 2=30\ \text{Blöcke}=67{,}5\ \text{h}`, String.raw`30:2=15\ \text{Lerntage}`],
              result: "Mit freiem Sonntag sind das zweieinhalb Wochen. Mit ein paar Tagen Puffer fängst du gut drei Wochen vorher an.",
            } },
          ],
        },
        {
          h2: "Fünf Regeln, die den Plan am Leben halten",
          blocks: [
            { steps: [
              "Das Fach mit dem größten Rückstand kommt zuerst, nicht dein Lieblingsfach.",
              "Die zwei Tage vor einer Klausur gehören nur diesem Fach.",
              "Rechne mindestens die Hälfte der Zeit selbst, statt nur zu lesen.",
              "Halte einen Tag pro Woche frei. Er fängt auch auf, was liegen geblieben ist.",
              "Beende die Woche mit einer Aufgabe pro Fach, ohne Hilfe. So siehst du ehrlich, wo du stehst.",
            ] },
          ],
        },
        {
          h2: "KI-Lernplan: aus deinen Unterlagen erstellt",
          blocks: [
            "Lade deine Vorlesungen hoch. TRED schlägt dir Fächer und Kapitel vor, du trägst die Prüfungstermine ein und wählst, wie viel Zeit du am Tag hast. Hakst du einen Block ab, rechnet TRED den Rest neu. Den Plan kannst du in den Kalender deines Handys übernehmen.",
          ],
        },
      ],
      faq: [
        { q: "Wann sollte ich mit dem Lernen anfangen?", a: "Das hängt von der Zahl der Kapitel ab. Der Rechner oben gibt dir die Lerntage. Zähl sie vom ersten Klausurtermin rückwärts und gib ein paar Tage Puffer dazu." },
        { q: "Was mache ich, wenn ich in Verzug bin?", a: "Streich zuerst das Zusammenfassen, nicht das Üben. Nimm dir alte Klausuren vor und lern die Themen, die dort immer wieder vorkommen." },
        { q: "Wie viele Stunden am Tag sind sinnvoll?", a: "Für viele sind vier bis fünf konzentrierte Stunden schon viel. Ein kleinerer Plan, den du einhältst, bringt mehr als ein großer, den du nach drei Tagen aufgibst." },
      ],
    },
  },
};
