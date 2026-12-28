import { tachesRecurrentesRepository, tachesRepository } from "@/lib/adapters/repositories";
import { jourSemaineISO } from "./services";
import { dependancesRepository } from "@/lib/adapters/dependances";

/**
 * Insere dans `taches` une occurrence pour chaque modele actif applicable a `date`
 * (journaliere, ou hebdomadaire au bon jour de semaine). Idempotent : ne recree
 * jamais une tache deja materialisee pour ce modele + cette date.
 */
export async function materialiserTachesRecurrentes(date: string): Promise<void> {
  const modeles = await tachesRecurrentesRepository.actives();
  const jour = jourSemaineISO(date);

  const applicables = modeles.filter((m) =>
    m.frequence === "journaliere" ? true : m.joursSemaine.includes(jour)
  );

  const occurrences = new Map<string, string>();
  const nouveaux = new Set<string>();
  for (const modele of applicables) {
    const dejaMaterialisee = await tachesRepository.parRecurrenceEtDate(modele.id, date);
    if (dejaMaterialisee) {
      occurrences.set(modele.id, dejaMaterialisee.id);
      continue;
    }
    const tache = await tachesRepository.create({
      date,
      texte: modele.texte,
      heure: modele.heure,
      objectifId: modele.objectifId,
      disciplineId: modele.disciplineId,
      tacheRecurrenteId: modele.id,
    });
    occurrences.set(modele.id, tache.id);
    nouveaux.add(modele.id);
  }
  await dependancesRepository.lierOccurrences(occurrences, nouveaux);
}
