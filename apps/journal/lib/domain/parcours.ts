/** Les objectifs structurent le cap, les tâches matérialisent les actions.
 * Une routine produit des occurrences indépendantes. Les prérequis restent
 * propres à chaque occurrence et ne bloquent pas les autres jours.
 */
export type ObjectifParcours = { id: string; parentId: string | null; disciplineId: string | null; nom: string };
export type TacheParcours = { id: string; objectifId: string | null; disciplineId: string | null; tacheRecurrenteId: string | null; fait: boolean; ignoree: boolean };

export function cheminObjectifs(id: string | null, objectifs: readonly ObjectifParcours[]): ObjectifParcours[] {
  const index = new Map(objectifs.map(o => [o.id, o]));
  const vus = new Set<string>();
  const chemin: ObjectifParcours[] = [];
  let courant = id;
  while (courant && !vus.has(courant)) {
    vus.add(courant);
    const objectif = index.get(courant);
    if (!objectif) break;
    chemin.unshift(objectif);
    courant = objectif.parentId;
  }
  return chemin;
}

export function disciplineDuParcours(tache: TacheParcours, objectifs: readonly ObjectifParcours[]): string | null {
  if (tache.disciplineId) return tache.disciplineId;
  return cheminObjectifs(tache.objectifId, objectifs).reverse().find(o => o.disciplineId)?.disciplineId ?? null;
}

export function appartientAuParcours(objectifId: string | null, racineId: string, objectifs: readonly ObjectifParcours[]): boolean {
  return cheminObjectifs(objectifId, objectifs).some(o => o.id === racineId);
}

export function prochaineAction<T extends TacheParcours>(taches: readonly T[], bloquee: (id: string) => boolean): T | null {
  return taches.find(t => !t.fait && !t.ignoree && !bloquee(t.id)) ?? null;
}
