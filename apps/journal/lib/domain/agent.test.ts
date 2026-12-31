import { test } from "node:test";
import assert from "node:assert/strict";
import { comprendre, ressemblance, type Contexte } from "../agent/comprendre";
import { lireTemps } from "../agent/temps";
import { decouper } from "../agent/modele";

const base: Contexte = {
  aujourdHui: "2026-12-31", // un jeudi
  taches: [{ id: "t1", texte: "Appeler la banque", date: "2026-12-31", heure: null, fait: false }, { id: "t2", texte: "Rendre le dossier", date: "2026-12-30", heure: "10:00", fait: false }, { id: "t3", texte: "Appeler maman", date: "2026-12-31", heure: null, fait: false }],
  routines: [], objectifs: [{ id: "o1", nom: "Courir 10 km" }], disciplines: [{ id: "d1", nom: "Sport", validee: false }, { id: "d2", nom: "Méditation", validee: false }], fil: null, appris: [],
};
const dire = (t: string, c: Partial<Contexte> = {}) => comprendre(t, { ...base, ...c });
const w = (t: string) => lireTemps(decouper(t).map((j) => j.mot), "2026-12-31");

test("les dates et les rythmes", () => {
  assert.equal(w("demain").date, "2027-01-01"); assert.equal(w("après-demain").date, "2027-01-02"); assert.equal(w("lundi 14h").date, "2027-01-04"); assert.equal(w("lundi 14h").heure, "14:00");
  assert.equal(w("jeudi").date, "2027-01-07"); assert.equal(w("le 15 janvier").date, "2027-01-15"); assert.equal(w("le 12").date, "2027-01-12"); assert.equal(w("dans 2 semaines").date, "2027-01-14");
  assert.deepEqual(w("tous les lundis et jeudis").jours, [1, 4]); assert.deepEqual(w("chaque matin").jours, [1, 2, 3, 4, 5, 6, 7]); assert.deepEqual(w("3 fois par semaine").jours, [1, 3, 5]);
  assert.equal(w("dem1 18h30").date, "2027-01-01"); assert.equal(w("18h30").heure, "18:30"); assert.equal(w("15 min").duree, 15);
});
test("raconter sa journée retrouve et coche ce qui existe", () => {
  const p = dire("aujourd'hui j'ai appelé la banque, j'ai fait ma séance de sport et j'ai réparé le vélo").propositions;
  assert.deepEqual(p.map((x) => [x.action, x.cible ?? null]), [["cocher", "t1"], ["valider", "d1"], ["tache", null]]);
  assert.equal(p[2].texte, "Réparer le vélo"); assert.equal(p[2].faite, true);
});
test("deux tâches qui partagent un verbe ne se confondent pas", () => {
  assert.equal(dire("j'ai appelé maman").propositions[0].cible, "t3");
  assert.ok(ressemblance("Appeler la banque", "appelé le plombier") < 0.5);
  assert.ok(ressemblance("Méditation", "méditer") > 0.9);
});
test("apprendre le piano donne un objectif, un premier pas et une routine à choisir", () => {
  const p = dire("je dois apprendre le piano").propositions;
  assert.deepEqual(p.map((x) => [x.action, x.texte, x.choisie]), [["objectif", "Apprendre le piano", true], ["tache", "Me documenter sur le piano", true], ["routine", "Piano, 15 min", false]]);
  assert.equal(p[1].lien, p[0].cle);
});
test("il se souvient de ce dont on parlait", () => {
  const un = dire("il faut que j'appelle le dentiste et que j'achète du pain");
  const fil = { propositions: un.propositions, valide: false, crees: {} };
  const deux = dire("non plutôt lundi à 10h", { fil });
  assert.equal(deux.remplace, true); assert.equal(deux.propositions[1].date, "2027-01-04"); assert.equal(deux.propositions[1].heure, "10:00"); assert.equal(deux.propositions[0].date, "2026-12-31");
  assert.equal(dire("mets la première demain", { fil }).propositions[0].date, "2027-01-01");
  assert.equal(dire("enlève la première", { fil }).propositions.length, 1);
  const piano = dire("je veux apprendre le piano"), suite = dire("15 min tous les soirs", { fil: { propositions: piano.propositions, valide: false, crees: {} } });
  const r = suite.propositions.find((x) => x.action === "routine")!; assert.equal(r.choisie, true); assert.equal(r.texte, "Piano, 15 min");
});
test("après validation, corriger déplace la vraie tâche", () => {
  const un = dire("acheter du pain"), r = dire("finalement demain", { fil: { propositions: un.propositions, valide: true, crees: { p0: "x9" } } });
  assert.deepEqual([r.propositions[0].action, r.propositions[0].cible, r.propositions[0].date], ["deplacer", "x9", "2027-01-01"]);
});
test("il retient une correction et ne propose pas deux fois la même chose", () => {
  assert.equal(dire("faire la vaisselle", { appris: [{ cle: "faire la vaisselle", genre: "routine" }] }).propositions[0].action, "routine");
  assert.equal(dire("appeler la banque").propositions[0].choisie, false);
  assert.equal(dire("j'ai pas appelé la banque").propositions.length, 0);
});
test("il répond aux questions avec les vraies données", () => {
  assert.match(dire("qu'est ce que j'ai à faire aujourd'hui").reponse, /3 choses.*Rendre le dossier/);
  assert.match(dire("est ce que j'ai appelé la banque ?").reponse, /pas encore/);
});
