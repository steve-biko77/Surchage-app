// Test a deux comptes (SURCH-23). Prouve qu'aucune requete ne renvoie les
// donnees d'un autre compte, au niveau des depots (la frontiere d'isolation).
//
// Necessite une base vivante : se lance a la bascule contre la branche dev.
//   npm run test:isolation            (DATABASE_URL requis)
//
// Cree deux comptes A et B, A remplit ses donnees, puis verifie que B ne voit
// rien de A sur chaque methode de lecture, et ne peut rien muter de A. Nettoie
// tout a la fin (suppression des comptes -> cascade).

import { randomUUID } from "node:crypto";
import { db } from "../lib/db/client";
import { user } from "../lib/db/auth-schema";
import { eq } from "drizzle-orm";
import {
  disciplinesRepository, programmesRepository, exercicesRepository,
  seriesRepository, objectifsRepository, seancesPlanifieesRepository,
  modelesSeanceRepository,
} from "../lib/adapters/repositories";

let echecs = 0;
function vrai(cond: boolean, message: string) {
  if (cond) {
    console.log(`  ok   ${message}`);
  } else {
    console.error(`  FAIL ${message}`);
    echecs++;
  }
}

async function creerCompte(suffixe: string): Promise<string> {
  const id = `test-${suffixe}-${randomUUID()}`;
  await db.insert(user).values({
    id,
    name: `Test ${suffixe}`,
    email: `${id}@exemple.test`,
    emailVerified: false,
  });
  return id;
}

async function main() {
  const A = await creerCompte("A");
  const B = await creerCompte("B");
  console.log(`Comptes de test : A=${A} B=${B}`);

  try {
    // A remplit ses donnees.
    const discA = await disciplinesRepository.create(A, "Muscu A", "#fff");
    const progA = await programmesRepository.create(A, "Bras A", "lundi", discA.id);
    const exoA = await exercicesRepository.create(A, { nom: "Curl A", programmeId: progA.id, groupeMusculaire: "biceps" });
    const objA = await objectifsRepository.create(A, { nom: "Objectif A", disciplineId: discA.id, heuresCible: 10 });
    await seriesRepository.create(A, { date: "2026-01-10", exerciceId: exoA.id, poids: 20, reps: 10, sets: 3 });
    const seanceA = await seancesPlanifieesRepository.create(A, { date: "2026-01-10", nom: "Seance A", exerciceIds: [exoA.id] });
    const modeleA = await modelesSeanceRepository.create(A, { nom: "Modele A", exerciceIds: [exoA.id] });

    console.log("\nB ne voit rien de A (lectures) :");
    vrai((await disciplinesRepository.all(B)).length === 0, "disciplines.all(B) vide");
    vrai((await programmesRepository.all(B)).length === 0, "programmes.all(B) vide");
    vrai((await objectifsRepository.all(B)).length === 0, "objectifs.all(B) vide");
    vrai((await seriesRepository.all(B)).length === 0, "series.all(B) vide");
    vrai((await seriesRepository.parExercice(B, exoA.id)).length === 0, "series.parExercice(B) vide");
    vrai((await seancesPlanifieesRepository.parDate(B, "2026-01-10")).length === 0, "seances.parDate(B) vide");
    vrai((await seancesPlanifieesRepository.entreDates(B, "2026-01-01", "2026-12-31")).length === 0, "seances.entreDates(B) vide");
    vrai((await modelesSeanceRepository.all(B)).length === 0, "modeles.all(B) vide");
    vrai((await exercicesRepository.parId(B, exoA.id)) === null, "exercices.parId(B, exoA) null");
    vrai((await exercicesRepository.parProgramme(B, progA.id)).length === 0, "exercices.parProgramme(B) vide");
    vrai((await objectifsRepository.parId(B, objA.id)) === null, "objectifs.parId(B, objA) null");

    console.log("\nB ne peut rien muter de A :");
    vrai((await modelesSeanceRepository.renommer(B, modeleA.id, "pirate")) === null, "modeles.renommer(B, modeleA) refuse");
    await modelesSeanceRepository.delete(B, modeleA.id);
    vrai((await modelesSeanceRepository.all(A)).some((m) => m.id === modeleA.id), "modeles.delete(B, modeleA) sans effet (A l'a toujours)");
    vrai((await seancesPlanifieesRepository.setStatut(B, seanceA.id, "realisee")) === null, "seances.setStatut(B, seanceA) refuse");
    await exercicesRepository.togglePrioritaire(B, exoA.id, true);
    vrai((await exercicesRepository.parId(A, exoA.id))?.prioritaire === false, "exoA reste non prioritaire apres tentative de B");

    console.log("\nA voit bien SES donnees :");
    vrai((await disciplinesRepository.all(A)).length === 1, "disciplines.all(A) = 1");
    vrai((await seriesRepository.all(A)).length === 1, "series.all(A) = 1");
    vrai((await seancesPlanifieesRepository.parDate(A, "2026-01-10")).length === 1, "seances.parDate(A) = 1");
    vrai((await exercicesRepository.parId(A, exoA.id))?.id === exoA.id, "exercices.parId(A, exoA) trouve");
  } finally {
    // Nettoyage : supprimer les comptes efface leurs donnees (cascade sur proprietaire_id).
    await db.delete(user).where(eq(user.id, A));
    await db.delete(user).where(eq(user.id, B));
    console.log("\nComptes de test supprimes.");
  }

  if (echecs > 0) {
    console.error(`\n${echecs} verification(s) en echec — ISOLATION INCOMPLETE.`);
    process.exit(1);
  }
  console.log("\nIsolation OK : aucun compte ne voit ni ne modifie les donnees de l'autre.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
