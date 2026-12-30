import assert from "node:assert/strict";
import { test } from "node:test";
import { correspond, ranger, relier, resume } from "./bibliotheque";
import { preparerIdee, titreIdee } from "./idees";

const note = (date: string, texte: string) => ({ date, texte, type: "jour" as const, label: "Note du jour" });
const seance = (date: string, texte: string, label: string) => ({ date, texte, type: "checkin" as const, label });
const livres = relier(
  [note("2026-12-30", "Belle journée"), note("2025-03-02", "Vieux souvenir"), seance("2026-12-29", "Ouverture sicilienne étudiée", "Échecs")],
  [{ id: "1", texte: "Une appli\navec des livres", lanceeLe: null, date: "2026-12-30" }],
  [{ nom: "Échecs", couleur: "#1d6fd0" }], "2026-12-30");
const par = (id: string) => livres.find((l) => l.id === id)!;

test("douze mois récents, plus les anciens mois écrits, les idées et les carnets", () => {
  assert.equal(livres.filter((l) => l.genre === "mois").length, 13);
  assert.equal(livres[0].id, "mois-2025-03");
  assert.deepEqual(par("mois-2026-12").jours, { total: 31, ecrits: [29, 30] });
  assert.equal(par("discipline-Échecs").blocs.length, 1);
});
test("un mois sans note reste vierge, sans texte inventé", () => {
  assert.equal(par("mois-2026-05").blocs.length, 0);
  assert.equal(resume(par("mois-2026-05")), "Encore vierge");
  assert.equal(resume(par("mois-2026-12")), "2 notes sur 2 jours");
});
test("la recherche ignore accents et casse et lit l'intérieur des livres", () => {
  assert.deepEqual(livres.filter((l) => correspond(l, "etudiee SICILIENNE")).map((l) => l.id), ["mois-2026-12", "discipline-Échecs"]);
});
test("ranger ne perd aucun livre", () => {
  for (const r of ["temps", "couleur", "epaisseur"] as const) assert.equal(new Set(ranger(livres, r).map((l) => l.id)).size, livres.length);
  assert.equal(ranger(livres, "temps")[0].id, "mois-2025-03");
});
test("janvier : les douze derniers mois passent l'année", () => {
  assert.equal(relier([], [], [], "2027-01-03")[0].id, "mois-2026-02");
});
test("idées : texte vide refusé, titre sur la première ligne", () => {
  assert.ok("erreur" in preparerIdee("  \n "));
  assert.equal(titreIdee("Une appli\navec des livres"), "Une appli");
});
