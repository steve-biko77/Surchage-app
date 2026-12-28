import { test } from "node:test";
import assert from "node:assert/strict";
import { dependancesValides, prerequisNonTermines } from "./dependances";

const liens = [
  { sujetId: "b", prerequisId: "a" },
  { sujetId: "c", prerequisId: "b" },
];

test("refuse les boucles directes et indirectes", () => {
  assert.equal(dependancesValides("a", ["a"], liens), false);
  assert.equal(dependancesValides("a", ["c"], liens), false);
  assert.equal(dependancesValides("c", ["a"], liens), true);
});

test("remplace les anciens liens avant de vérifier le graphe", () => {
  assert.equal(dependancesValides("b", [], liens), true);
  assert.deepEqual(prerequisNonTermines("c", liens, new Set(["a"])), ["b"]);
  assert.deepEqual(prerequisNonTermines("c", liens, new Set(["a", "b"])), []);
});
