// Import du referentiel d'exercices libre de droits (SURCH-14).
//
// Rejouable : relance -> met a jour sans dupliquer (cle = ref_externe, l'id du
// jeu free-exercise-db). N'insere que des exercices de REFERENCE (programme_id
// NULL, est_reference = true) ; ne touche jamais aux exercices d'usage
// existants ni a leur historique de series.
//
// Usage :
//   npm run importer-referentiel -- --dry-run   (aucune base, affiche le rapport)
//   npm run importer-referentiel                (ecrit en base ; DATABASE_URL requis)
//
// Le mode normal se connecte via DATABASE_URL : c'est donc un humain qui le
// lance, avec la chaine de la base dev puis de la prod.

import { readFileSync } from "node:fs";
import {
  type ExerciceSource,
  groupePrincipal,
  muscleDetailDepuisSource,
  equipementFr,
  effortFr,
  niveauFr,
  mecaniqueFr,
  urlImage,
} from "../lib/referentiel/mapping";

const DRY_RUN = process.argv.includes("--dry-run");

const SOURCE = new URL(
  "../lib/referentiel/free-exercise-db/exercises.json",
  import.meta.url
);

function typeChargeDepuisEquipement(equipment: string | null): string {
  switch (equipment) {
    case "barbell":
    case "e-z curl bar":
      return "barre";
    case "cable":
      return "poulie";
    case "body only":
      return "poids_du_corps";
    case "dumbbell":
    case "kettlebells":
      return "haltere";
    default:
      return "haltere";
  }
}

type LigneExercice = {
  refExterne: string;
  nom: string;
  groupeMusculaire: string;
  equipement: string | null;
  niveau: string | null;
  mecanique: string | null;
  typeEffort: string | null;
  typeCharge: string;
  instructions: string[];
  mediaUrls: string[];
  muscles: { muscle: string; role: "primaire" | "secondaire" }[];
};

function main() {
  const source: ExerciceSource[] = JSON.parse(readFileSync(SOURCE, "utf8"));

  const lignes: LigneExercice[] = [];
  const ecartes: { id: string; nom: string; primaires: string[] }[] = [];
  const musclesNonReconnus = new Map<string, number>();

  for (const ex of source) {
    const groupe = groupePrincipal(ex);
    if (!groupe) {
      // Aucun muscle primaire n'a de groupe (ex. "neck") : on ecarte, on signale,
      // on ne devine pas.
      ecartes.push({ id: ex.id, nom: ex.name, primaires: ex.primaryMuscles });
      continue;
    }

    const muscles: LigneExercice["muscles"] = [];
    for (const m of ex.primaryMuscles) {
      const d = muscleDetailDepuisSource(m);
      if (d) muscles.push({ muscle: d, role: "primaire" });
      else musclesNonReconnus.set(m, (musclesNonReconnus.get(m) ?? 0) + 1);
    }
    for (const m of ex.secondaryMuscles) {
      const d = muscleDetailDepuisSource(m);
      if (d) muscles.push({ muscle: d, role: "secondaire" });
      else musclesNonReconnus.set(m, (musclesNonReconnus.get(m) ?? 0) + 1);
    }

    lignes.push({
      refExterne: ex.id,
      nom: ex.name,
      groupeMusculaire: groupe,
      equipement: equipementFr(ex.equipment),
      niveau: niveauFr(ex.level),
      mecanique: mecaniqueFr(ex.mechanic),
      typeEffort: effortFr(ex.force),
      typeCharge: typeChargeDepuisEquipement(ex.equipment),
      instructions: ex.instructions ?? [],
      mediaUrls: (ex.images ?? []).map(urlImage),
      muscles,
    });
  }

  rapport(source.length, lignes, ecartes, musclesNonReconnus);

  if (DRY_RUN) {
    console.log("\n[dry-run] aucune ecriture en base.");
    return;
  }
  return ecrire(lignes);
}

function rapport(
  total: number,
  lignes: LigneExercice[],
  ecartes: { id: string; nom: string; primaires: string[] }[],
  musclesNonReconnus: Map<string, number>
) {
  console.log(`Jeu source : ${total} exercices.`);
  console.log(`A importer : ${lignes.length} exercices de reference.`);
  console.log(`Ecartes (aucun groupe musculaire) : ${ecartes.length}.`);
  for (const e of ecartes) {
    console.log(`  - ${e.id} (${e.nom}) : primaires = ${e.primaires.join(", ") || "aucun"}`);
  }
  if (musclesNonReconnus.size > 0) {
    console.log("\nMuscles source sans equivalent ferme (SIGNALES, non devines," +
      " donc absents du detail musculaire) :");
    for (const [m, n] of [...musclesNonReconnus.entries()].sort((a, b) => b[1] - a[1])) {
      console.log(`  - "${m}" : ${n} occurrence(s)`);
    }
  }
}

async function ecrire(lignes: LigneExercice[]) {
  // Import differe : ne charge le client (et donc la connexion) qu'en mode reel.
  const { db } = await import("../lib/db/client");
  const { exercices, exercicesMuscles } = await import("../lib/db/schema");
  const { eq } = await import("drizzle-orm");

  let inseres = 0;
  let majs = 0;

  for (const l of lignes) {
    const champs = {
      nom: l.nom,
      programmeId: null,
      groupeMusculaire: l.groupeMusculaire,
      estReference: true,
      refExterne: l.refExterne,
      equipement: l.equipement,
      niveau: l.niveau,
      mecanique: l.mecanique,
      typeEffort: l.typeEffort,
      typeCharge: l.typeCharge,
      instructions: l.instructions,
      mediaUrls: l.mediaUrls,
    };

    const [existant] = await db
      .select({ id: exercices.id })
      .from(exercices)
      .where(eq(exercices.refExterne, l.refExterne));

    let id: string;
    if (existant) {
      await db.update(exercices).set(champs).where(eq(exercices.id, existant.id));
      id = existant.id;
      majs++;
    } else {
      const [cree] = await db.insert(exercices).values(champs).returning({ id: exercices.id });
      id = cree.id;
      inseres++;
    }

    // Detail musculaire : re-synchronise proprement (efface puis reinsere).
    await db.delete(exercicesMuscles).where(eq(exercicesMuscles.exerciceId, id));
    if (l.muscles.length > 0) {
      await db.insert(exercicesMuscles).values(
        l.muscles.map((m) => ({ exerciceId: id, muscle: m.muscle, role: m.role }))
      );
    }
  }

  console.log(`\nEcrit en base : ${inseres} inseres, ${majs} mis a jour.`);
}

main();
