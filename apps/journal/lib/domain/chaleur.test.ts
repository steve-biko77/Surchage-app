import assert from "node:assert/strict";
import { test } from "node:test";
import { chaleurDuJour } from "./chaleur";

test("la chaleur va de la braise au blanc et monte à chaque validation", () => {
  assert.equal(chaleurDuJour(0, 5), 0.12);
  assert.equal(chaleurDuJour(5, 5), 1);
  for (let i = 1; i <= 5; i++) assert.ok(chaleurDuJour(i, 5) > chaleurDuJour(i - 1, 5));
});
test("aucune discipline : une braise, pas une erreur", () => assert.equal(chaleurDuJour(0, 0), 0.12));
