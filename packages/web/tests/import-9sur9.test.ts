import { describe, expect, test } from "bun:test";
import { cleanTitle, docKindOf, joinPages, subjectNameOf } from "../src/api/import9/mapping";
import { looksLikeVideo, parseNeufVideoName } from "../src/api/lib/course-video";

describe("copie 9/9 → TRED", () => {
  test("les sortes de fichiers", () => {
    expect(docKindOf("skript")).toBe("vorlesung");
    expect(docKindOf("uebung")).toBe("uebung");
    expect(docKindOf("altklausur")).toBe("klausur");
    expect(docKindOf("formelsammlung")).toBe("other");
    expect(docKindOf(null)).toBe("other");
  });

  test("le titre perd les restes de PowerPoint", () => {
    expect(cleanTitle("Microsoft PowerPoint - TM3_Uebungsaufgaben_Kap_1_V2.0.pptx.pdf")).toBe("TM3_Uebungsaufgaben_Kap_1_V2.0");
    expect(cleanTitle("V02.pdf")).toBe("V02");
    expect(cleanTitle(".pdf")).toBe("Dokument");
  });

  test("le texte garde un marqueur par page, dans l'ordre", () => {
    expect(joinPages([{ page: 2, content: " B " }, { page: 1, content: "A" }])).toBe("[[SEITE 1]]\nA\n\n[[SEITE 2]]\nB");
    expect(joinPages([])).toBe("");
  });

  test("le nom du Fach", () => {
    expect(subjectNameOf({ id: "tm3", code: "TM3", nameDe: "Technische Mechanik 3" })).toBe("TM3 – Technische Mechanik 3");
    expect(subjectNameOf({ id: "x" })).toBe("x");
  });

  test("le nom des vidéos de 9/9", () => {
    expect(parseNeufVideoName("tm3-3__2-uebung-teil-1.mp4")).toEqual({ chapterId: "tm3-3", position: 2, title: "Übung Teil 1" });
    expect(parseNeufVideoName("elk-1__1-dioden.mp4")).toEqual({ chapterId: "elk-1", position: 1, title: "Dioden" });
    expect(parseNeufVideoName("readme.txt")).toBeNull();
  });

  test("le type réel d'une vidéo", () => {
    const mp4 = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    expect(looksLikeVideo(mp4)).toBe("mp4");
    expect(looksLikeVideo(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]))).toBe("webm");
    expect(looksLikeVideo(new TextEncoder().encode("%PDF-1.7 hello"))).toBeNull();
  });
});
