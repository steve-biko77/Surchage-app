import test from "node:test";
import assert from "node:assert/strict";
import { cheminObjectifs, disciplineDuParcours, appartientAuParcours, prochaineAction } from "./parcours";

const objectifs = [
  { id: "cap", parentId: null, disciplineId: "sport", nom: "Endurance" },
  { id: "etape", parentId: "cap", disciplineId: null, nom: "Courir 5 km" },
];
const action = { id: "a", objectifId: "etape", disciplineId: null, tacheRecurrenteId: null, fait: false, ignoree: false };

test("le parcours relie le cap à ses étapes et hérite de la discipline", () => {
  assert.deepEqual(cheminObjectifs("etape", objectifs).map(o => o.id), ["cap", "etape"]);
  assert.equal(disciplineDuParcours(action, objectifs), "sport");
  assert.equal(appartientAuParcours("etape", "cap", objectifs), true);
  assert.equal(disciplineDuParcours({ ...action, disciplineId: "lecture" }, objectifs), "lecture");
});
test("une boucle ancienne ne bloque pas la lecture", () => {
  assert.equal(cheminObjectifs("a", [{ id: "a", parentId: "a", disciplineId: null, nom: "A" }]).length, 1);
});
test("la prochaine action évite les tâches bloquées, ignorées et terminées", () => {
  assert.equal(prochaineAction([{ ...action, id: "b" }, { ...action, ignoree: true }, { ...action, fait: true }, action], id => id === "b")?.id, "a");
});
