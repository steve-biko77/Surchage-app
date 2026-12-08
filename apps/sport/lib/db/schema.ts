import { pgTable, text, real, integer, boolean, timestamp, uuid, primaryKey } from "drizzle-orm/pg-core";

// --- Coeur de domaine : schema de persistance (adapter Postgres) ---
// Chaque table correspond a une entite du diagramme de classes (chapitre IV, Figure 1)

export const disciplines = pgTable("disciplines", {
  id: uuid("id").defaultRandom().primaryKey(),
  nom: text("nom").notNull(),
  couleur: text("couleur").notNull().default("#4C6FFF"),
});

export const objectifs = pgTable("objectifs", {
  id: uuid("id").defaultRandom().primaryKey(),
  nom: text("nom").notNull(),
  disciplineId: uuid("discipline_id").references(() => disciplines.id),
  heuresCible: real("heures_cible").notNull(),
  minutesInvesties: integer("minutes_investies").notNull().default(0),
  deadline: text("deadline"), // ISO date string, nullable
  createdAt: timestamp("created_at").defaultNow(),
  type: text("type").notNull().default("temps"), // "temps" | "performance"
  poidsCible: real("poids_cible"),
});

export const programmes = pgTable("programmes", {
  id: uuid("id").defaultRandom().primaryKey(),
  nom: text("nom").notNull(), // ex: "Bras", "Jambes", "Basket"
  jourSemaine: text("jour_semaine").notNull(), // "lundi".."dimanche"
  disciplineId: uuid("discipline_id").references(() => disciplines.id),
});

export const exercices = pgTable("exercices", {
  id: uuid("id").defaultRandom().primaryKey(),
  nom: text("nom").notNull(),
  programmeId: uuid("programme_id").references(() => programmes.id),
  groupeMusculaire: text("groupe_musculaire").notNull(), // dos, biceps, triceps, epaules, pectoraux, jambes, avant-bras, abdominaux, mollets
  prioritaire: boolean("prioritaire").notNull().default(false),
  ordre: integer("ordre").notNull().default(0),
  repPlancher: integer("rep_plancher").notNull().default(8),
  repPlafond: integer("rep_plafond").notNull().default(12),
  typeCharge: text("type_charge").notNull().default("haltere"), // "haltere" | "poulie" | "barre" | "poids_du_corps"
  uniteMesure: text("unite_mesure").notNull().default("repetitions"), // "repetitions" | "duree"
  dureePlancherSec: integer("duree_plancher_sec"),
  dureePlafondSec: integer("duree_plafond_sec"),
  // Champs du referentiel d'exercices (SURCH-13). Tous nullables, sans defaut :
  // la version deployee avant la migration continue de tourner, et les 36
  // exercices existants les recoivent a vide. Remplis par l'import (SURCH-14).
  equipement: text("equipement"), // halteres, barre, poulie, machine guidee, poids du corps, elastique, aucun
  niveau: text("niveau"), // debutant, intermediaire, confirme
  mecanique: text("mecanique"), // polyarticulaire | isolation
  typeEffort: text("type_effort"), // poussee | tirage | statique
  instructions: text("instructions").array(), // consignes d'execution, une par etape
  mediaUrls: text("media_urls").array(), // illustrations du referentiel importe
  videoUrl: text("video_url"), // lien de demonstration mis en cache (SURCH-20)
  reposRecommandeSec: integer("repos_recommande_sec"),
  // Bibliotheque d'exercices (SURCH-14). Un exercice de reference existe seul,
  // sans programme (programme_id NULL) et marque est_reference. ref_externe =
  // identifiant stable du jeu free-exercise-db, cle d'idempotence de l'import.
  estReference: boolean("est_reference").notNull().default(false),
  refExterne: text("ref_externe"),
});

export const objectifsExercices = pgTable(
  "objectifs_exercices",
  {
    objectifId: uuid("objectif_id").references(() => objectifs.id).notNull(),
    exerciceId: uuid("exercice_id").references(() => exercices.id).notNull(),
  },
  (table) => [primaryKey({ columns: [table.objectifId, table.exerciceId] })]
);

export const series = pgTable("series", {
  id: uuid("id").defaultRandom().primaryKey(),
  date: text("date").notNull(), // ISO date "2026-08-04"
  exerciceId: uuid("exercice_id").references(() => exercices.id).notNull(),
  poids: real("poids").notNull().default(0),
  reps: integer("reps").notNull(),
  sets: integer("sets").notNull(),
  dureeSecondes: integer("duree_secondes"), // rempli seulement si l'exercice a uniteMesure = "duree"
  note: text("note").default(""),
  source: text("source").notNull().default("manuel"), // "manuel" | "strava" | "boditrax" (Phase 4)
  createdAt: timestamp("created_at").defaultNow(),
});

export const objectifsDuJour = pgTable("objectifs_du_jour", {
  id: uuid("id").defaultRandom().primaryKey(),
  date: text("date").notNull(),
  texte: text("texte").notNull(),
});

export const exercicesMuscles = pgTable("exercices_muscles", {
  id: uuid("id").defaultRandom().primaryKey(),
  exerciceId: uuid("exercice_id").references(() => exercices.id).notNull(),
  muscle: text("muscle").notNull(),
  // valeurs possibles, referentiel ferme :
  // deltoide_anterieur, deltoide_lateral, deltoide_posterieur, trapeze,
  // grand_dorsal, pectoraux, biceps, triceps, avant_bras, abdominaux, obliques,
  // quadriceps, ischio_jambiers, fessiers, mollets
  role: text("role").notNull(), // "primaire" | "secondaire"
});

export const seancesPlanifiees = pgTable("seances_planifiees", {
  id: uuid("id").defaultRandom().primaryKey(),
  date: text("date").notNull(),
  nom: text("nom").notNull(),
  disciplineId: uuid("discipline_id").references(() => disciplines.id),
  exerciceIds: text("exercice_ids").notNull(), // JSON.stringify(string[]), ordre inclus
  statut: text("statut").notNull().default("planifiee"), // "planifiee" | "realisee"
  source: text("source").notNull().default("manuel"), // "manuel" | "ia" (Phase 4)
});

// Modeles de seance reutilisables (SURCH-17). Avant, ils vivaient dans le
// localStorage du navigateur : perdus d'un appareil a l'autre. Meme forme que
// seancesPlanifiees pour la liste ordonnee (exerciceIds en JSON, ordre inclus).
export const modelesSeance = pgTable("modeles_seance", {
  id: uuid("id").defaultRandom().primaryKey(),
  nom: text("nom").notNull(),
  disciplineId: uuid("discipline_id").references(() => disciplines.id),
  exerciceIds: text("exercice_ids").notNull(), // JSON.stringify(string[]), ordre inclus
  createdAt: timestamp("created_at").defaultNow(),
});

// Tables d'authentification (SURCH-22), generees par la CLI Better Auth.
export * from "./auth-schema";
