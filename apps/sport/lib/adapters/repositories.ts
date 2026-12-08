// Adapters de sortie (secondary/driven) - implementent les ports de persistance
// en s'appuyant sur Drizzle + Postgres. Chapitre V, 5.2.
//
// ISOLATION PAR PROPRIETAIRE (SURCH-23). Chaque methode qui touche des donnees
// personnelles prend proprietaireId en PREMIER parametre, obligatoire, et
// l'applique dans la requete. Une requete qui oublie le filtre ne compile pas :
// c'est la seule disposition qui survit a l'oubli. Le catalogue d'exercices de
// reference (est_reference) est commun a tous : les lectures d'exercices
// renvoient "mes exercices OU la reference", les ecritures restent a moi.

import { db } from "../db/client";
import {
  disciplines, objectifs, programmes, exercices, series, objectifsDuJour,
  objectifsExercices, seancesPlanifiees, exercicesMuscles, modelesSeance,
} from "../db/schema";
import { eq, inArray, and, or, gte, lte, asc } from "drizzle-orm";
import type { JourSemaine, StatutSeancePlanifiee, MuscleDetail, RoleMuscle } from "../domain/types";

export const disciplinesRepository = {
  async all(proprietaireId: string) {
    return db.select().from(disciplines).where(eq(disciplines.proprietaireId, proprietaireId));
  },
  async create(proprietaireId: string, nom: string, couleur: string) {
    const [row] = await db.insert(disciplines).values({ nom, couleur, proprietaireId }).returning();
    return row;
  },
};

export const programmesRepository = {
  async all(proprietaireId: string) {
    return db.select().from(programmes).where(eq(programmes.proprietaireId, proprietaireId));
  },
  async parJour(proprietaireId: string, jourSemaine: JourSemaine) {
    return db
      .select()
      .from(programmes)
      .where(and(eq(programmes.proprietaireId, proprietaireId), eq(programmes.jourSemaine, jourSemaine)));
  },
  async create(proprietaireId: string, nom: string, jourSemaine: JourSemaine, disciplineId: string | null) {
    const [row] = await db.insert(programmes).values({ nom, jourSemaine, disciplineId, proprietaireId }).returning();
    return row;
  },
  async changerJour(proprietaireId: string, id: string, jourSemaine: JourSemaine) {
    const [row] = await db
      .update(programmes)
      .set({ jourSemaine })
      .where(and(eq(programmes.id, id), eq(programmes.proprietaireId, proprietaireId)))
      .returning();
    return row;
  },
  /** Inverse le jourSemaine de deux programmes (demande explicite du cahier des charges) */
  async inverser(proprietaireId: string, idA: string, idB: string) {
    const [a] = await db
      .select()
      .from(programmes)
      .where(and(eq(programmes.id, idA), eq(programmes.proprietaireId, proprietaireId)));
    const [b] = await db
      .select()
      .from(programmes)
      .where(and(eq(programmes.id, idB), eq(programmes.proprietaireId, proprietaireId)));
    if (!a || !b) throw new Error("Programme introuvable");
    await db
      .update(programmes)
      .set({ jourSemaine: b.jourSemaine })
      .where(and(eq(programmes.id, a.id), eq(programmes.proprietaireId, proprietaireId)));
    await db
      .update(programmes)
      .set({ jourSemaine: a.jourSemaine })
      .where(and(eq(programmes.id, b.id), eq(programmes.proprietaireId, proprietaireId)));
  },
};

/** "Mes exercices OU le catalogue de reference" : la condition de lecture commune. */
function mienOuReference(proprietaireId: string) {
  return or(eq(exercices.estReference, true), eq(exercices.proprietaireId, proprietaireId));
}

export const exercicesRepository = {
  async parProgramme(proprietaireId: string, programmeId: string) {
    return db
      .select()
      .from(exercices)
      .where(and(eq(exercices.programmeId, programmeId), eq(exercices.proprietaireId, proprietaireId)))
      .orderBy(exercices.ordre);
  },
  async parIds(proprietaireId: string, ids: string[]) {
    if (ids.length === 0) return [];
    return db.select().from(exercices).where(and(inArray(exercices.id, ids), mienOuReference(proprietaireId)));
  },
  async parId(proprietaireId: string, id: string) {
    const [row] = await db.select().from(exercices).where(and(eq(exercices.id, id), mienOuReference(proprietaireId)));
    return row ?? null;
  },
  async all(proprietaireId: string) {
    return db.select().from(exercices).where(mienOuReference(proprietaireId));
  },
  async create(proprietaireId: string, input: {
    nom: string;
    programmeId: string | null;
    groupeMusculaire: string;
    prioritaire?: boolean;
    ordre?: number;
    typeCharge?: string;
    repPlancher?: number;
    repPlafond?: number;
    uniteMesure?: string;
    dureePlancherSec?: number | null;
    dureePlafondSec?: number | null;
  }) {
    const [row] = await db.insert(exercices).values({ ...input, proprietaireId }).returning();
    return row;
  },
  /**
   * Bibliotheque (SURCH-14) : exercices de REFERENCE uniquement, communs a tous.
   * Pas de filtre proprietaire a dessein -- cette methode ne lit que des lignes
   * est_reference = true, donc elle ne peut pas renvoyer de donnee personnelle.
   */
  async bibliotheque(filtres: { groupe?: string; equipement?: string; niveau?: string }) {
    const conditions = [eq(exercices.estReference, true)];
    if (filtres.groupe) conditions.push(eq(exercices.groupeMusculaire, filtres.groupe));
    if (filtres.equipement) conditions.push(eq(exercices.equipement, filtres.equipement));
    if (filtres.niveau) conditions.push(eq(exercices.niveau, filtres.niveau));
    return db.select().from(exercices).where(and(...conditions)).orderBy(exercices.nom);
  },
  async togglePrioritaire(proprietaireId: string, id: string, prioritaire: boolean) {
    const [row] = await db
      .update(exercices)
      .set({ prioritaire })
      .where(and(eq(exercices.id, id), eq(exercices.proprietaireId, proprietaireId)))
      .returning();
    return row;
  },
};

export const seriesRepository = {
  async parExercice(proprietaireId: string, exerciceId: string) {
    return db
      .select()
      .from(series)
      .where(and(eq(series.exerciceId, exerciceId), eq(series.proprietaireId, proprietaireId)));
  },
  async parExercices(proprietaireId: string, exerciceIds: string[]) {
    if (exerciceIds.length === 0) return [];
    return db
      .select()
      .from(series)
      .where(and(inArray(series.exerciceId, exerciceIds), eq(series.proprietaireId, proprietaireId)));
  },
  async parDate(proprietaireId: string, date: string) {
    return db.select().from(series).where(and(eq(series.date, date), eq(series.proprietaireId, proprietaireId)));
  },
  async all(proprietaireId: string) {
    return db.select().from(series).where(eq(series.proprietaireId, proprietaireId));
  },
  async create(proprietaireId: string, input: {
    date: string;
    exerciceId: string;
    poids: number;
    reps: number;
    sets: number;
    dureeSecondes?: number | null;
    note?: string;
  }) {
    const [row] = await db.insert(series).values({ ...input, proprietaireId }).returning();
    return row;
  },
  async delete(proprietaireId: string, id: string) {
    await db.delete(series).where(and(eq(series.id, id), eq(series.proprietaireId, proprietaireId)));
  },
};

export const objectifsRepository = {
  async all(proprietaireId: string) {
    return db.select().from(objectifs).where(eq(objectifs.proprietaireId, proprietaireId));
  },
  async parId(proprietaireId: string, id: string) {
    const [row] = await db
      .select()
      .from(objectifs)
      .where(and(eq(objectifs.id, id), eq(objectifs.proprietaireId, proprietaireId)));
    return row ?? null;
  },
  async create(proprietaireId: string, input: {
    nom: string;
    disciplineId: string | null;
    heuresCible: number;
    deadline?: string | null;
    type?: "temps" | "performance";
    poidsCible?: number | null;
  }) {
    const [row] = await db.insert(objectifs).values({ ...input, proprietaireId }).returning();
    return row;
  },
  async ajouterMinutes(proprietaireId: string, id: string, minutes: number) {
    const [existant] = await db
      .select()
      .from(objectifs)
      .where(and(eq(objectifs.id, id), eq(objectifs.proprietaireId, proprietaireId)));
    if (!existant) throw new Error("Objectif introuvable");
    const [row] = await db
      .update(objectifs)
      .set({ minutesInvesties: existant.minutesInvesties + minutes })
      .where(and(eq(objectifs.id, id), eq(objectifs.proprietaireId, proprietaireId)))
      .returning();
    return row;
  },
  async delete(proprietaireId: string, id: string) {
    await db.delete(objectifs).where(and(eq(objectifs.id, id), eq(objectifs.proprietaireId, proprietaireId)));
  },
};

/**
 * Relation plusieurs-a-plusieurs "priorise" entre objectifs et exercices.
 * Pas de colonne proprietaire propre : l'isolation passe par l'objectif, qui,
 * lui, appartient a quelqu'un. Chaque methode verifie ou joint cet objectif.
 */
export const objectifsExercicesRepository = {
  async all(proprietaireId: string) {
    return db
      .select({ objectifId: objectifsExercices.objectifId, exerciceId: objectifsExercices.exerciceId })
      .from(objectifsExercices)
      .innerJoin(objectifs, eq(objectifsExercices.objectifId, objectifs.id))
      .where(eq(objectifs.proprietaireId, proprietaireId));
  },
  async parObjectif(proprietaireId: string, objectifId: string) {
    const [obj] = await db
      .select({ id: objectifs.id })
      .from(objectifs)
      .where(and(eq(objectifs.id, objectifId), eq(objectifs.proprietaireId, proprietaireId)));
    if (!obj) return [];
    return db.select().from(objectifsExercices).where(eq(objectifsExercices.objectifId, objectifId));
  },
  async parExercice(proprietaireId: string, exerciceId: string) {
    return db
      .select({ objectifId: objectifsExercices.objectifId, exerciceId: objectifsExercices.exerciceId })
      .from(objectifsExercices)
      .innerJoin(objectifs, eq(objectifsExercices.objectifId, objectifs.id))
      .where(and(eq(objectifsExercices.exerciceId, exerciceId), eq(objectifs.proprietaireId, proprietaireId)));
  },
  /** Remplace l'integralite des exercices lies a un objectif (verifie la propriete). */
  async setLiens(proprietaireId: string, objectifId: string, exerciceIds: string[]) {
    const [obj] = await db
      .select({ id: objectifs.id })
      .from(objectifs)
      .where(and(eq(objectifs.id, objectifId), eq(objectifs.proprietaireId, proprietaireId)));
    if (!obj) throw new Error("Objectif introuvable");
    await db.delete(objectifsExercices).where(eq(objectifsExercices.objectifId, objectifId));
    if (exerciceIds.length === 0) return;
    await db.insert(objectifsExercices).values(exerciceIds.map((exerciceId) => ({ objectifId, exerciceId })));
  },
};

/**
 * Detail des muscles primaires/secondaires par exercice (fiche). Donnee de
 * catalogue, pas personnelle : pas de filtre proprietaire. L'acces est deja
 * borne en amont -- on ne lit le detail que d'un exercice qu'on a pu charger
 * (via exercicesRepository, lui filtre). setPourExercice/all servent a l'import.
 */
export const exercicesMusclesRepository = {
  async all() {
    return db.select().from(exercicesMuscles);
  },
  async parExercice(exerciceId: string) {
    return db.select().from(exercicesMuscles).where(eq(exercicesMuscles.exerciceId, exerciceId));
  },
  async setPourExercice(exerciceId: string, muscles: Array<{ muscle: MuscleDetail; role: RoleMuscle }>) {
    await db.delete(exercicesMuscles).where(eq(exercicesMuscles.exerciceId, exerciceId));
    if (muscles.length === 0) return;
    await db.insert(exercicesMuscles).values(muscles.map((m) => ({ exerciceId, muscle: m.muscle, role: m.role })));
  },
};

export const objectifsDuJourRepository = {
  async parDate(proprietaireId: string, date: string) {
    const rows = await db
      .select()
      .from(objectifsDuJour)
      .where(and(eq(objectifsDuJour.date, date), eq(objectifsDuJour.proprietaireId, proprietaireId)));
    return rows[0] ?? null;
  },
  async set(proprietaireId: string, date: string, texte: string) {
    const existant = await objectifsDuJourRepository.parDate(proprietaireId, date);
    if (existant) {
      const [row] = await db
        .update(objectifsDuJour)
        .set({ texte })
        .where(and(eq(objectifsDuJour.id, existant.id), eq(objectifsDuJour.proprietaireId, proprietaireId)))
        .returning();
      return row;
    }
    const [row] = await db.insert(objectifsDuJour).values({ date, texte, proprietaireId }).returning();
    return row;
  },
};

function serializeExerciceIds(ids: string[]) {
  return JSON.stringify(ids);
}
function deserializeExerciceIds(json: string): string[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const seancesPlanifieesRepository = {
  async parDate(proprietaireId: string, date: string) {
    const rows = await db
      .select()
      .from(seancesPlanifiees)
      .where(and(eq(seancesPlanifiees.date, date), eq(seancesPlanifiees.proprietaireId, proprietaireId)));
    return rows.map((r) => ({ ...r, exerciceIds: deserializeExerciceIds(r.exerciceIds) }));
  },
  async entreDates(proprietaireId: string, dateDebut: string, dateFin: string) {
    const rows = await db
      .select()
      .from(seancesPlanifiees)
      .where(
        and(
          eq(seancesPlanifiees.proprietaireId, proprietaireId),
          gte(seancesPlanifiees.date, dateDebut),
          lte(seancesPlanifiees.date, dateFin)
        )
      );
    return rows.map((r) => ({ ...r, exerciceIds: deserializeExerciceIds(r.exerciceIds) }));
  },
  async create(proprietaireId: string, input: {
    date: string;
    nom: string;
    disciplineId?: string | null;
    exerciceIds: string[];
    source?: string;
  }) {
    const [row] = await db
      .insert(seancesPlanifiees)
      .values({ ...input, proprietaireId, exerciceIds: serializeExerciceIds(input.exerciceIds) })
      .returning();
    return { ...row, exerciceIds: deserializeExerciceIds(row.exerciceIds) };
  },
  /** Nouvel ordre des exercices. L'ordre vit dans la colonne, pas ailleurs. */
  async setExerciceIds(proprietaireId: string, id: string, exerciceIds: string[]) {
    const [row] = await db
      .update(seancesPlanifiees)
      .set({ exerciceIds: serializeExerciceIds(exerciceIds) })
      .where(and(eq(seancesPlanifiees.id, id), eq(seancesPlanifiees.proprietaireId, proprietaireId)))
      .returning();
    return row ? { ...row, exerciceIds: deserializeExerciceIds(row.exerciceIds) } : null;
  },
  async setStatut(proprietaireId: string, id: string, statut: StatutSeancePlanifiee) {
    const [row] = await db
      .update(seancesPlanifiees)
      .set({ statut })
      .where(and(eq(seancesPlanifiees.id, id), eq(seancesPlanifiees.proprietaireId, proprietaireId)))
      .returning();
    return row ? { ...row, exerciceIds: deserializeExerciceIds(row.exerciceIds) } : null;
  },
  async delete(proprietaireId: string, id: string) {
    await db.delete(seancesPlanifiees).where(and(eq(seancesPlanifiees.id, id), eq(seancesPlanifiees.proprietaireId, proprietaireId)));
  },
};

export const modelesSeanceRepository = {
  async all(proprietaireId: string) {
    const rows = await db
      .select()
      .from(modelesSeance)
      .where(eq(modelesSeance.proprietaireId, proprietaireId))
      .orderBy(asc(modelesSeance.createdAt));
    return rows.map((r) => ({ ...r, exerciceIds: deserializeExerciceIds(r.exerciceIds) }));
  },
  async create(proprietaireId: string, input: { nom: string; disciplineId?: string | null; exerciceIds: string[] }) {
    const [row] = await db
      .insert(modelesSeance)
      .values({
        nom: input.nom,
        disciplineId: input.disciplineId ?? null,
        exerciceIds: serializeExerciceIds(input.exerciceIds),
        proprietaireId,
      })
      .returning();
    return { ...row, exerciceIds: deserializeExerciceIds(row.exerciceIds) };
  },
  async renommer(proprietaireId: string, id: string, nom: string) {
    const [row] = await db
      .update(modelesSeance)
      .set({ nom })
      .where(and(eq(modelesSeance.id, id), eq(modelesSeance.proprietaireId, proprietaireId)))
      .returning();
    return row ? { ...row, exerciceIds: deserializeExerciceIds(row.exerciceIds) } : null;
  },
  async delete(proprietaireId: string, id: string) {
    await db.delete(modelesSeance).where(and(eq(modelesSeance.id, id), eq(modelesSeance.proprietaireId, proprietaireId)));
  },
};
