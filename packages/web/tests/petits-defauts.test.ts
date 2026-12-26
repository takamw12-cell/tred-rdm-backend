import { describe, expect, test } from "bun:test";
import { shortCode } from "../src/api/lib/programme-suggest";
import { interpolate } from "../src/web/i18n";
import { premierJour } from "../src/web/lib/programme-vue";

describe("pluriels", () => {
  const s = "{n} {n|carte|cartes}";
  test("singulier et pluriel", () => {
    expect(interpolate(s, { n: 1 }, "fr")).toBe("1 carte");
    expect(interpolate(s, { n: 2 }, "fr")).toBe("2 cartes");
  });
  test("zéro : singulier en français seulement", () => {
    expect(interpolate(s, { n: 0 }, "fr")).toBe("0 carte");
    expect(interpolate("{n} {n|card|cards}", { n: 0 }, "en")).toBe("0 cards");
  });
});

describe("nom court d'une matière", () => {
  test("mots entiers", () => expect(shortCode("cours-test-waermeuebertragung")).toBe("cours-test"));
  test("un nom qui tient reste entier", () => expect(shortCode("Wärmeübertragung")).toBe("Wärmeübertragung"));
  test("un mot trop long finit par « … », et l'appliquer deux fois ne change rien", () => {
    const code = shortCode("Verbrennungskraftmaschinen");
    expect(code).toBe("Verbrennungskraftma…");
    expect(shortCode(code)).toBe(code);
  });
});

describe("premier jour du programme", () => {
  const jour = "2026-12-26";
  test("le matin : aujourd'hui", () => expect(premierJour(jour, 9 * 60)).toBe(jour));
  test("le soir : demain", () => expect(premierJour(jour, 19 * 60, ["2027-02-14"])).toBe("2026-12-27"));
  test("examen demain : aujourd'hui, même le soir", () => expect(premierJour(jour, 19 * 60, ["2026-12-27", "2027-02-14"])).toBe(jour));
});
