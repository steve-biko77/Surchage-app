import test from "node:test";
import assert from "node:assert/strict";
import { construireAssociations } from "./associations";

test("les associations distinguent héritage, prérequis et suggestions à valider", () => {
  const rows = construireAssociations({
    objectifs: [
      { id:"g", nom:"Courir", parentId:null, disciplineId:"sport" },
      { id:"s", nom:"5 km", parentId:"g", disciplineId:null }
    ],
    disciplines: [{ id:"sport", nom:"Sport" }],
    taches: [
      { id:"a", texte:"Préparer", date:"2026-12-01", objectifId:"s", disciplineId:null, tacheRecurrenteId:null, fait:true, ignoree:false },
      { id:"b", texte:"Courir", date:"2026-12-02", objectifId:null, disciplineId:"sport", tacheRecurrenteId:null, fait:false, ignoree:false }
    ],
    routines: [{ id:"r", texte:"Marche", objectifId:"g", disciplineId:null, actif:true }],
    dependances: [{ sujetId:"b", prerequisId:"a" }], dependancesRoutines: [], depuis:"2026-11-01"
  });
  assert.equal(rows.find(r => r.id==="s")?.disciplineNom, "Sport");
  assert.deepEqual(rows.find(r => r.id==="b")?.prerequis, [{id:"a", texte:"Préparer"}]);
  assert.deepEqual(rows.find(r => r.id==="b")?.suggestions?.map(s => s.id), ["g","s"]);
  assert.deepEqual(rows.find(r => r.id==="a")?.pistes, []);
  assert.equal(rows.find(r => r.id==="r")?.lienObjectif, "g");
});
