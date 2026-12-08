// Tests des correspondances free-exercise-db -> vocabulaire ferme (SURCH-14).
// Le point sensible : un libelle musculaire sans equivalent exact DOIT renvoyer
// null (il sera signale), jamais une valeur devinee.

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  groupeDepuisMuscle,
  muscleDetailDepuisSource,
  equipementFr,
  effortFr,
  niveauFr,
  mecaniqueFr,
  urlImage,
  groupePrincipal,
  type ExerciceSource,
} from "./mapping";

describe("mapping free-exercise-db", () => {
  test("groupe : correspondances nettes, neck sans groupe", () => {
    assert.equal(groupeDepuisMuscle("shoulders"), "epaules"); // exact au niveau groupe
    assert.equal(groupeDepuisMuscle("lats"), "dos");
    assert.equal(groupeDepuisMuscle("lower back"), "dos");
    assert.equal(groupeDepuisMuscle("quadriceps"), "jambes");
    assert.equal(groupeDepuisMuscle("glutes"), "jambes");
    assert.equal(groupeDepuisMuscle("neck"), null); // aucun groupe -> signale
    assert.equal(groupeDepuisMuscle("inconnu"), null);
  });

  test("muscle detaille : exact uniquement, les ambigus renvoient null", () => {
    assert.equal(muscleDetailDepuisSource("chest"), "pectoraux");
    assert.equal(muscleDetailDepuisSource("lats"), "grand_dorsal");
    assert.equal(muscleDetailDepuisSource("traps"), "trapeze");
    assert.equal(muscleDetailDepuisSource("hamstrings"), "ischio_jambiers");
    // ambigus / sans equivalent -> null, jamais devines :
    assert.equal(muscleDetailDepuisSource("shoulders"), null); // 3 deltoides
    assert.equal(muscleDetailDepuisSource("middle back"), null);
    assert.equal(muscleDetailDepuisSource("lower back"), null);
    assert.equal(muscleDetailDepuisSource("neck"), null);
    assert.equal(muscleDetailDepuisSource("adductors"), null);
    assert.equal(muscleDetailDepuisSource("abductors"), null);
  });

  test("equipement : libelles FR, autre par defaut, null si absent", () => {
    assert.equal(equipementFr("barbell"), "barre");
    assert.equal(equipementFr("e-z curl bar"), "barre");
    assert.equal(equipementFr("body only"), "poids du corps");
    assert.equal(equipementFr("cable"), "poulie");
    assert.equal(equipementFr("kettlebells"), "kettlebell");
    assert.equal(equipementFr("un truc inconnu"), "autre");
    assert.equal(equipementFr(null), null);
  });

  test("effort, niveau, mecanique", () => {
    assert.equal(effortFr("push"), "poussée");
    assert.equal(effortFr("static"), "statique");
    assert.equal(effortFr(null), null);
    assert.equal(niveauFr("beginner"), "débutant");
    assert.equal(niveauFr("expert"), "confirmé");
    assert.equal(mecaniqueFr("compound"), "polyarticulaire");
    assert.equal(mecaniqueFr("isolation"), "isolation");
    assert.equal(mecaniqueFr(null), null);
  });

  test("urlImage : URL absolue jsDelivr", () => {
    assert.equal(
      urlImage("3_4_Sit-Up/0.jpg"),
      "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/3_4_Sit-Up/0.jpg"
    );
  });

  test("groupePrincipal : premier primaire reconnu, null si aucun", () => {
    const base: Omit<ExerciceSource, "primaryMuscles"> = {
      id: "x", name: "X", force: null, level: null, mechanic: null,
      equipment: null, secondaryMuscles: [], instructions: [], category: "strength", images: [],
    };
    assert.equal(groupePrincipal({ ...base, primaryMuscles: ["abdominals"] }), "abdominaux");
    assert.equal(groupePrincipal({ ...base, primaryMuscles: ["shoulders"] }), "epaules");
    assert.equal(groupePrincipal({ ...base, primaryMuscles: ["neck"] }), null); // ecarte + signale
  });
});
