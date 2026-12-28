import { eq, inArray } from "drizzle-orm";
import { db } from "../db/client";
import { recurrentesDependances, taches, tachesDependances, tachesRecurrentes } from "../db/schema";
import { dependancesValides, type LienDependance } from "../domain/dependances";

type TypeSujet = "tache" | "recurrente";

export const dependancesRepository = {
  async all(type: TypeSujet): Promise<LienDependance[]> {
    if (type === "tache") {
      return db.select({ sujetId: tachesDependances.tacheId, prerequisId: tachesDependances.prerequisId }).from(tachesDependances);
    }
    return db.select({ sujetId: recurrentesDependances.modeleId, prerequisId: recurrentesDependances.prerequisId }).from(recurrentesDependances);
  },
  async remplacer(type: TypeSujet, sujetId: string, ids: string[]): Promise<string | null> {
    const prerequis = [...new Set(ids)];
    const existants = type === "tache"
      ? await db.select({ id: taches.id }).from(taches)
      : await db.select({ id: tachesRecurrentes.id }).from(tachesRecurrentes);
    const connus = new Set(existants.map((item) => item.id));
    if (!connus.has(sujetId) || prerequis.some((id) => !connus.has(id))) return "Une étape est introuvable.";
    if (!dependancesValides(sujetId, prerequis, await this.all(type))) return "Ces liens créeraient une boucle.";
    if (type === "tache" && prerequis.length) {
      const rows = await db.select({ id: taches.id, fait: taches.fait }).from(taches).where(inArray(taches.id, [sujetId, ...prerequis]));
      if (rows.find((row) => row.id === sujetId)?.fait && rows.some((row) => row.id !== sujetId && !row.fait)) {
        return "Rouvre cette tâche avant de lui ajouter un prérequis inachevé.";
      }
    }
    await db.transaction(async (tx) => {
      if (type === "tache") {
        await tx.delete(tachesDependances).where(eq(tachesDependances.tacheId, sujetId));
        if (prerequis.length) await tx.insert(tachesDependances).values(prerequis.map((prerequisId) => ({ tacheId: sujetId, prerequisId })));
      } else {
        await tx.delete(recurrentesDependances).where(eq(recurrentesDependances.modeleId, sujetId));
        if (prerequis.length) await tx.insert(recurrentesDependances).values(prerequis.map((prerequisId) => ({ modeleId: sujetId, prerequisId })));
      }
    });
    return null;
  },
  async etatTache(id: string) {
    const liens = await this.all("tache");
    const ids = liens.filter((lien) => lien.sujetId === id).map((lien) => lien.prerequisId);
    const rows = ids.length ? await db.select({ id: taches.id, fait: taches.fait, texte: taches.texte }).from(taches).where(inArray(taches.id, ids)) : [];
    return { liens, bloquants: rows.filter((row) => !row.fait) };
  },
  async lierOccurrences(occurrences: Map<string, string>, nouveaux: ReadonlySet<string>) {
    const liens = await this.all("recurrente");
    const valeurs = liens.flatMap(({ sujetId, prerequisId }) => {
      const tacheId = occurrences.get(sujetId);
      const prerequis = occurrences.get(prerequisId);
      return tacheId && prerequis && nouveaux.has(sujetId) ? [{ tacheId, prerequisId: prerequis }] : [];
    });
    if (valeurs.length) await db.insert(tachesDependances).values(valeurs).onConflictDoNothing();
  },
};
