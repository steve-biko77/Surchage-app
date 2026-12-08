// Correspondances entre le jeu free-exercise-db et le vocabulaire ferme de
// Surcharge (SURCH-14). Fonctions pures, testees dans mapping.test.ts.
//
// Regle d'or : on ne devine jamais une correspondance musculaire. Un libelle
// source sans equivalent exact renvoie null, et le script d'import le SIGNALE
// au lieu de l'inventer ou de l'ignorer en silence.

import type { GroupeMusculaire, MuscleDetail } from "../domain/types";

/** Un enregistrement du jeu free-exercise-db (champs utilises). */
export type ExerciceSource = {
  id: string;
  name: string;
  force: string | null;
  level: string | null;
  mechanic: string | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images: string[];
};

// --- Groupe musculaire (9 valeurs). Niveau grossier : la biblio s'interroge
// par groupe. "shoulders" -> "epaules" est exact a ce niveau (pas une
// supposition sur le faisceau). Seul "neck" n'a aucun groupe correspondant. ---
const GROUPE_PAR_MUSCLE: Record<string, GroupeMusculaire> = {
  abdominals: "abdominaux",
  biceps: "biceps",
  triceps: "triceps",
  chest: "pectoraux",
  shoulders: "epaules",
  forearms: "avant-bras",
  calves: "mollets",
  lats: "dos",
  "middle back": "dos",
  "lower back": "dos",
  traps: "dos",
  quadriceps: "jambes",
  hamstrings: "jambes",
  glutes: "jambes",
  adductors: "jambes",
  abductors: "jambes",
  // "neck" : volontairement absent -> null -> signale.
};

/** Groupe musculaire pour un muscle source, ou null s'il n'a pas de groupe. */
export function groupeDepuisMuscle(muscle: string): GroupeMusculaire | null {
  return GROUPE_PAR_MUSCLE[muscle] ?? null;
}

// --- Muscle detaille (15 valeurs fermees). EXACT uniquement. Les libelles
// ambigus ("shoulders" = trois deltoides) ou sans equivalent ("middle back",
// "lower back", "neck", "adductors", "abductors") renvoient null et sont
// signales : jamais devines. ---
const MUSCLE_DETAIL_PAR_SOURCE: Record<string, MuscleDetail> = {
  abdominals: "abdominaux",
  biceps: "biceps",
  triceps: "triceps",
  chest: "pectoraux",
  forearms: "avant_bras",
  calves: "mollets",
  lats: "grand_dorsal",
  traps: "trapeze",
  quadriceps: "quadriceps",
  hamstrings: "ischio_jambiers",
  glutes: "fessiers",
  // ambigus / sans equivalent -> absents volontairement :
  // shoulders, "middle back", "lower back", neck, adductors, abductors
};

/** Muscle detaille ferme pour un muscle source, ou null si non reconnu. */
export function muscleDetailDepuisSource(muscle: string): MuscleDetail | null {
  return MUSCLE_DETAIL_PAR_SOURCE[muscle] ?? null;
}

// --- Equipement (texte libre FR). Pas une correspondance musculaire : on peut
// donner un libelle raisonnable pour tout, null si le jeu ne precise rien. ---
const EQUIPEMENT_FR: Record<string, string> = {
  "body only": "poids du corps",
  machine: "machine guidée",
  dumbbell: "haltères",
  barbell: "barre",
  "e-z curl bar": "barre",
  cable: "poulie",
  bands: "élastique",
  kettlebells: "kettlebell",
  "medicine ball": "ballon lesté",
  "exercise ball": "swiss ball",
  "foam roll": "rouleau",
  other: "autre",
};

export function equipementFr(equipment: string | null): string | null {
  if (!equipment) return null;
  return EQUIPEMENT_FR[equipment] ?? "autre";
}

const EFFORT_FR: Record<string, string> = {
  push: "poussée",
  pull: "tirage",
  static: "statique",
};
export function effortFr(force: string | null): string | null {
  return force ? EFFORT_FR[force] ?? null : null;
}

const NIVEAU_FR: Record<string, string> = {
  beginner: "débutant",
  intermediate: "intermédiaire",
  expert: "confirmé",
};
export function niveauFr(level: string | null): string | null {
  return level ? NIVEAU_FR[level] ?? null : null;
}

const MECANIQUE_FR: Record<string, string> = {
  compound: "polyarticulaire",
  isolation: "isolation",
};
export function mecaniqueFr(mechanic: string | null): string | null {
  return mechanic ? MECANIQUE_FR[mechanic] ?? null : null;
}

/** URL absolue d'une image du jeu, servie par le CDN jsDelivr (pas copiee). */
export function urlImage(chemin: string): string {
  return `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/${chemin}`;
}

/**
 * Groupe musculaire d'un exercice source : celui de son premier muscle primaire
 * reconnu. null si aucun primaire n'a de groupe (ex. "neck" seul) -> l'import
 * ecarte l'exercice et le signale, plutot que de deviner.
 */
export function groupePrincipal(ex: ExerciceSource): GroupeMusculaire | null {
  for (const m of ex.primaryMuscles) {
    const g = groupeDepuisMuscle(m);
    if (g) return g;
  }
  return null;
}
