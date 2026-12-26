import { describe, expect, test } from "bun:test";
import { blocksForPages, chaptersInside, suggestChapters } from "../src/api/lib/programme-suggest";

/** Les vrais noms de fichiers du fondateur (et le début de leur première page). */
const d = (title: string, head = "", pageCount = 30) => ({ id: title, title, head, pageCount });
const kept = (docs: ReturnType<typeof d>[], s = "") => suggestChapters(docs, s).filter((c) => c.keep).map((c) => c.title);

describe("un fichier de cours = un chapitre", () => {
  test("TM3 : le titre vient de la première page, l'introduction et le planning sont décochés", () => {
    const h = (n: string, t: string) => `Prof. Dr.-Ing. J. Harder\nVersion 2.1\n${n}/ 1\nFachbereich 06\nTechnische Mechanik\n${n}. ${t}\nDie zur Verfügung gestellten Unterlagen`;
    expect(
      kept([
        d("Microsoft PowerPoint - TM3_KAP_04_Vers_2.4", h("04", "Kinetik von Massenpunkthaufen und Starrkörpern")),
        d("Microsoft PowerPoint - TM3_KAP_00_Vers_2.2.pptx", h("00", "Einführung in die Lehrveranstaltung TM3")),
        d("(Microsoft PowerPoint - TM3_KAP_01_Vers_2.1_in_Vorbereitung_während_WS_22-23.pptx)", h("01", "Kinematik des Massenpunktes")),
        d("Microsoft PowerPoint - TM3_KAP_02_Vers_2.2.pptx", h("02", "Kinetik des Massenpunktes")),
        d("TM3_Planung_Themen_2026-27_V1.0.xls", "Ablauf Übungen"),
      ]),
    ).toEqual(["Kinematik des Massenpunktes", "Kinetik des Massenpunktes", "Kinetik von Massenpunkthaufen und Starrkörpern"]);
  });

  test("KE1 : nom du fichier nettoyé, jamais une date de diapositive", () => {
    const slide = "FH AACHEN\nUNIVERSITY OF APPLIED SCIENCES\n17. Dezember 2021 | 1\nKONSTRUKTIONSLEHRE";
    expect(kept([d("08_Schraubenverbindung_2021_neu", slide), d("03_Nietverbindung_2021", "KE 1 Vorlesung\nNietverbindungen"), d("00_Einfuehrung_2025", "FH Aachen"), d("06_Schweissen_2023_ohne_obsolete_Folien", slide)])).toEqual([
      "Nietverbindung",
      "Schweissen",
      "Schraubenverbindung",
    ]);
  });

  test("GWF : « V05.pdf » prend le titre du contenu ; deux versions du même cours n'en font qu'une", () => {
    const h = (k: number, t: string) => `Grundlagen der Werkstoffkunde und Fertigungstechnik (GWF)\nVorlesungsskript – Kap. ${k}\n${t}`;
    expect(kept([d("V05", h(6, "Nichteisen Metalle")), d("V06", h(6, "Nichteisen Metalle")), d("V04", h(4, "Stähle und Gusseisen")), d("V13", h(13, "Urformen"))])).toEqual(["Stähle und Gusseisen", "Nichteisen Metalle", "Urformen"]);
  });

  test("Thermo : deux cours au même titre sont départagés par la ligne suivante", () => {
    const h = (n: number, a: string, b: string) => `Technische Thermodynamik WiSe 26/27\n© FH AACHEN | Prof. 19. Oktober 2026 | 1\nTechnische Thermodynamik\n${n}. Vorlesung\n${a}\n${b}`;
    expect(
      kept([
        d("TT_V04_03_WiSe_251013_1Hauptsatz_offen", h(4, "1. Hauptsatz der Thermodynamik", "Offene Systeme")),
        d("TT_V03_05_WiSe_251012_1Hauptsatz_geschl", h(3, "1. Hauptsatz der Thermodynamik", "Geschlossene Systeme")),
        d("TT_V08_01_Quasistatische_ZAe_3", h(8, "Polytrope quasistatische Zustandsänderung", "Temperaturabhängigkeit")),
        d("TT_V08_02_Quasistatische_ZAe_3", h(8, "Polytrope quasistatische Zustandsänderung", "Temperaturabhängigkeit")),
      ]),
    ).toEqual(["1. Hauptsatz der Thermodynamik – Geschlossene Systeme", "1. Hauptsatz der Thermodynamik – Offene Systeme", "Polytrope quasistatische Zustandsänderung – Temperaturabhängigkeit"]);
  });

  test("ELK : un chapitre sur deux fichiers garde sa plage", () => {
    expect(
      kept([
        d("Elektronik-Vorlesung Kapitel 3.4 - 3.6 - mit Notizen", "© FH 7. Mai 2026 | 1\nProf. S. Haas Elektronik\nKapitel 3 - Transistoren"),
        d("Elektronik-Vorlesung Kapitel 3.1 - 3.3 - mit Notizen", "© FH 30. April 2026 | 1\nProf. S. Haas Elektronik – Kapitel 3\n3. Transistoren\n1"),
        d("Elektronik-Vorlesung Kapitel 2 - mit Notizen", "© FH 16. April 2026 | 1\nProf. S. Haas Elektronik\n2. Dioden"),
        d("E4 - Mitschrift", "Übung"),
      ]),
    ).toEqual(["Dioden", "Transistoren (3.1 – 3.3)", "Transistoren (3.4 – 3.6)"]);
  });

  test("Physik : « 03 Energie und Leistung »", () => {
    expect(kept([d("10 gedaempfte + erzwungene Schwingung"), d("03 Energie und Leistung", "Physik\n16.04.2026\n3\nEnergie und Leistung"), d("11 Welle")])).toEqual(["Energie und Leistung", "gedaempfte + erzwungene Schwingung", "Welle"]);
  });

  test("rien ne disparaît : ce qui est décoché reste dans la liste", () => {
    const docs = [d("TZ_P_Merkblatt_V15"), d("05_Vorlesung_Gewinde_Oberflaechen_V01")];
    expect(suggestChapters(docs).map((c) => [c.title, c.keep])).toEqual([["Gewinde Oberflaechen", true], ["TZ P Merkblatt", false]]);
  });
});

describe("polycopié unique et durée", () => {
  const doc = (textContent: string, pageCount = 90) => ({ id: "s", title: "Skript", kind: "vorlesung", pageCount, textContent });
  test("ses chapitres de premier niveau, avec leur longueur", () => {
    const text = "[[SEITE 1]]\n1 Grundlagen\n1.1 Kräfte\n[[SEITE 20]]\n2 Fachwerke\n[[SEITE 80]]\n3 Reibung";
    expect(chaptersInside(doc(text))?.map((c) => [c.title, c.blocks])).toEqual([["Grundlagen", 1], ["Fachwerke", 2], ["Reibung", 1]]);
  });
  test("pas de vrai sommaire : aucun chapitre inventé", () => {
    expect(chaptersInside(doc("[[SEITE 1]]\n30 September 2021 | 3\n1 Koordinatensystem wählen\n2 Schnittufer"))).toBeNull();
  });
  test("les blocs suivent les pages", () => expect([10, 26, 61, 165].map(blocksForPages)).toEqual([1, 2, 3, 4]));
});
