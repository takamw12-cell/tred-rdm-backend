import { describe, expect, test } from "bun:test";
import { nextStep } from "../src/web/lib/today";

const rien = { docs: 0, hasPlan: false, blocksLeft: 0, cardsDue: 0 };
describe("Aujourd'hui — une seule chose à faire", () => {
  test("nouvel inscrit : déposer un cours", () => expect(nextStep(rien)).toBe("upload"));
  test("un bloc du programme passe avant les cartes", () => expect(nextStep({ docs: 3, hasPlan: true, blocksLeft: 2, cardsDue: 9 })).toBe("block"));
  test("sans bloc : les cartes", () => expect(nextStep({ docs: 3, hasPlan: false, blocksLeft: 0, cardsDue: 9 })).toBe("cards"));
  test("ni bloc ni carte : faire son programme", () => expect(nextStep({ ...rien, docs: 3 })).toBe("plan"));
  test("tout est fait", () => expect(nextStep({ docs: 3, hasPlan: true, blocksLeft: 0, cardsDue: 0 })).toBe("done"));
  test("un programme sans document ne renvoie pas à l'import", () => expect(nextStep({ ...rien, hasPlan: true, blocksLeft: 1 })).toBe("block"));
});
