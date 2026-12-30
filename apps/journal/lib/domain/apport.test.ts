import { test } from "node:test";
import assert from "node:assert/strict";
import { libelleApport, lireApport, variation } from "./apport";

test("une quantité vide, nulle ou absurde n'avance rien", () => {
  for (const x of [null, undefined, "", "abc", 0, -5, Infinity, 1e9]) assert.equal(lireApport(x, "metrique"), null);
});
test("les minutes sont entières, les unités gardent deux décimales et la virgule", () => {
  assert.equal(lireApport("20,4", "temps"), 20);
  assert.equal(lireApport("0,25", "metrique"), 0.25);
  assert.equal(lireApport(0.2, "temps"), null);
});
test("un objectif à faire baisser avance en diminuant", () => {
  assert.deepEqual(variation({ type: "metrique", sens: "decroissant" }, 0.5), { champ: "valeur", delta: -0.5 });
  assert.deepEqual(variation({ type: "metrique", sens: "croissant" }, 10), { champ: "valeur", delta: 10 });
  assert.deepEqual(variation({ type: "temps", sens: null }, 30), { champ: "minutes", delta: 30 });
});
test("le libellé dit le sens et l'unité", () => {
  assert.equal(libelleApport({ type: "temps", unite: null, sens: null }, 20), "+20 min");
  assert.equal(libelleApport({ type: "metrique", unite: "kg", sens: "decroissant" }, 0.5), "−0,5 kg");
});
