import { describe, expect, test } from "bun:test";

import {
  blocMaintenant,
  chargeParMatiere,
  chargeParSemaine,
  compteARebours,
  finDuBloc,
  minutesDe,
  pauseEntre,
  programmeIcs,
  type VueBloc,
  type VueFach,
  type VueJour,
} from "../src/web/lib/programme-vue";

/**
 * L'affichage de « Mein Klausurplan », repris de l'app de révision 9/9 :
 * journée minutée, compte à rebours, charge restante, fichier .ics.
 */

const bloc = (id: string, date: string, slot: string, fachId: string, code: string): VueBloc => ({ id, date, slot, fachId, code, kind: "cours", title: "Kapitel 8", part: "" });

const FAECHER: VueFach[] = [
  { id: "tm2", code: "TM2", name: "Technische Mechanik 2", examDate: "2027-02-11" },
  { id: "elt", code: "ELT", name: "Elektrotechnik", examDate: "2027-02-11" },
  { id: "gwf", code: "GWF", name: "Werkstoffkunde", examDate: "2027-02-09" },
  { id: "alt", code: "ALT", name: "Déjà passée", examDate: "2026-12-01" },
];

const JOURS: VueJour[] = [
  { date: "2026-12-21", exam: null, repos: false, blocs: [bloc("tm2#1", "2026-12-21", "08:30", "tm2", "TM2")] },
  {
    date: "2026-12-22",
    exam: null,
    repos: false,
    blocs: [bloc("tm2#2", "2026-12-22", "08:30", "tm2", "TM2"), bloc("gwf#1", "2026-12-22", "11:15", "gwf", "GWF"), bloc("tm2#3", "2026-12-22", "15:00", "tm2", "TM2")],
  },
  { date: "2026-12-28", exam: null, repos: false, blocs: [bloc("elt#1", "2026-12-28", "08:30", "elt", "ELT"), bloc("2026-12-28#bilan", "2026-12-28", "15:00", "", "Bilan")] },
];

describe("heures d'un bloc", () => {
  test("un bloc dure 2 h 15", () => {
    expect(finDuBloc("08:30")).toBe("10:45");
    expect(finDuBloc("15:00")).toBe("17:15");
  });

  test("une heure illisible ne donne ni NaN ni fausse heure", () => {
    expect(minutesDe("8h30")).toBeNull();
    expect(minutesDe("25:00")).toBeNull();
    expect(finDuBloc("")).toBe("");
  });

  test("pause courte, repas, chevauchement", () => {
    expect(pauseEntre("08:30", "11:15")).toEqual({ minutes: 30, repas: false });
    expect(pauseEntre("11:15", "15:00")).toEqual({ minutes: 90, repas: true });
    expect(pauseEntre("08:30", "09:00")).toBeNull();
  });
});

describe("maintenant", () => {
  const blocs = JOURS[1]!.blocs;

  test("pendant un bloc, c'est lui", () => {
    expect(blocMaintenant(blocs, 9 * 60, new Set())).toEqual({ bloc: blocs[0]!, etat: "en-cours" });
  });

  test("entre deux blocs, le suivant", () => {
    expect(blocMaintenant(blocs, 11 * 60, new Set())?.bloc.id).toBe("gwf#1");
    expect(blocMaintenant(blocs, 11 * 60, new Set())?.etat).toBe("suivant");
  });

  test("un bloc coché est passé, et le soir il n'y a plus rien", () => {
    expect(blocMaintenant(blocs, 9 * 60, new Set(["tm2#2"]))?.bloc.id).toBe("gwf#1");
    expect(blocMaintenant(blocs, 20 * 60, new Set())).toBeNull();
  });
});

describe("compte à rebours", () => {
  const tuiles = compteARebours(FAECHER, "2026-12-22");

  test("la plus proche d'abord, les passées retirées", () => {
    expect(tuiles.map((t) => t.code)).toEqual(["GWF", "ELT", "TM2"]);
    expect(tuiles[0]!.jours).toBe(49);
  });

  test("deux Klausuren le même jour sont signalées", () => {
    expect(tuiles.find((t) => t.code === "TM2")!.memeJour).toBe(2);
    expect(tuiles.find((t) => t.code === "GWF")!.memeJour).toBe(1);
  });
});

describe("charge restante", () => {
  test("par matière : à partir d'aujourd'hui, sans les blocs cochés ni le bilan", () => {
    const { lignes, total } = chargeParMatiere(JOURS, FAECHER, "2026-12-22", new Set(["gwf#1"]));
    expect(lignes.map((l) => [l.code, l.blocs])).toEqual([
      ["TM2", 2],
      ["ELT", 1],
      ["ALT", 0],
      ["GWF", 0],
    ]);
    expect(total).toEqual({ blocs: 3, minutes: 3 * 135 });
  });

  test("par semaine : les deux Klausuren du même jour apparaissent", () => {
    const semaines = chargeParSemaine(JOURS, FAECHER, "2026-12-22", new Set());
    expect(semaines[0]!.lundi).toBe("2026-12-21");
    expect(semaines[0]!.minutes).toBe(3 * 135);
    expect(semaines[1]!.parFach.map((p) => p.code).sort()).toEqual(["Bilan", "ELT"]);
    const fevrier = semaines.find((s) => s.lundi === "2027-02-08")!;
    expect(fevrier.exams[0]!.code).toBe("GWF");
    expect(fevrier.exams.map((e) => e.code).sort()).toEqual(["ELT", "GWF", "TM2"]);
    expect(semaines.some((s) => s.exams.some((e) => e.code === "ALT"))).toBe(false);
  });
});

describe("fichier .ics", () => {
  const base = {
    faecher: FAECHER,
    jours: JOURS,
    aujourdhui: "2026-12-22",
    titreBloc: (b: VueBloc) => `${b.code} · ${b.title}`,
    titreKlausur: (f: VueFach) => `Klausur ${f.code}, ${f.name}`,
    stamp: "20261222T120000Z",
  };

  test("Klausuren seules : journée entière, rappels, pas de bloc", () => {
    const ics = programmeIcs({ ...base, periode: 7, avecBlocs: false, rappels: true });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270209");
    expect(ics).toContain("DTEND;VALUE=DATE:20270210");
    expect(ics).toContain("TRIGGER:-P7D");
    expect(ics).toContain("TRIGGER:-PT6H");
    // La virgule du titre est échappée.
    expect(ics).toContain("SUMMARY:Klausur TM2\\, Technische Mechanik 2");
    expect(ics).not.toContain("ALT");
  });

  test("avec les blocs : heure locale flottante, période respectée", () => {
    const ics = programmeIcs({ ...base, periode: 7, avecBlocs: true, rappels: false });
    expect(ics).toContain("DTSTART:20261222T083000");
    expect(ics).toContain("DTEND:20261222T104500");
    // Le 21 est passé ; 7 jours = du 22 au 28 inclus, comme dans 9/9.
    expect(ics).not.toContain("20261221T");
    expect(ics).toContain("DTSTART:20261228T083000");
    expect(ics).not.toContain("TRIGGER");
    expect(programmeIcs({ ...base, periode: 6, avecBlocs: true, rappels: false })).not.toContain("20261228T");
  });

  test("aucune ligne ne dépasse 75 octets", () => {
    const long: VueFach = { id: "x", code: "KE1", name: "Konstruktionselemente ".repeat(8), examDate: "2027-03-22" };
    const ics = programmeIcs({ ...base, faecher: [long], periode: 7, avecBlocs: false, rappels: false });
    for (const ligne of ics.split("\r\n")) expect(new TextEncoder().encode(ligne).length).toBeLessThanOrEqual(75);
  });
});
