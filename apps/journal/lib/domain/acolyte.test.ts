import assert from "node:assert/strict";
import { test } from "node:test";
import { paroleAcolyte } from "./acolyte";

const s = (nom: string, fait: boolean, serie: number) => ({ nom, fait, serie });

test("met en avant la plus longue série encore ouverte", () => {
  assert.match(paroleAcolyte({ suivis: [s("Sport", false, 3), s("Échecs", false, 12), s("Lecture", true, 40)], heure: 10 }), /^Échecs tient depuis 12 jours/);
});
test("après une validation, annonce la série et ce qui reste", () => {
  assert.equal(paroleAcolyte({ suivis: [s("Sport", true, 4), s("Échecs", false, 12)], heure: 10, derniere: "Sport" }), "Sport, 4 jours de suite. Encore 1.");
});
test("une validation annulée n'est plus annoncée", () => {
  assert.doesNotMatch(paroleAcolyte({ suivis: [s("Sport", false, 0), s("Échecs", false, 0)], heure: 10, derniere: "Sport" }), /Sport/);
});
test("le soir, parle de minuit sans inventer de série", () => {
  assert.equal(paroleAcolyte({ suivis: [s("Sport", false, 0), s("Échecs", false, 1)], heure: 22 }), "Encore 2 disciplines avant minuit, si tu veux.");
});
test("journée complète, vide et panne", () => {
  assert.match(paroleAcolyte({ suivis: [s("Sport", true, 1)], heure: 23 }), /Tout est allumé/);
  assert.match(paroleAcolyte({ suivis: [], heure: null }), /première discipline/);
  assert.match(paroleAcolyte({ suivis: [s("Sport", true, 1)], heure: 9, panne: true }), /pas parti/);
});
