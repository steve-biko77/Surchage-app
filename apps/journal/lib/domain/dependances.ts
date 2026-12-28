export type LienDependance = { sujetId: string; prerequisId: string };

export class DependanceError extends Error {}

/** Vérifie le remplacement des prérequis sans introduire de boucle. */
export function dependancesValides(sujetId: string, prerequis: string[], liens: LienDependance[]): boolean {
  const graphe = new Map<string, string[]>();
  for (const lien of liens) {
    if (lien.sujetId === sujetId) continue;
    graphe.set(lien.sujetId, [...(graphe.get(lien.sujetId) ?? []), lien.prerequisId]);
  }
  const visites = new Set<string>();
  const atteintSujet = (id: string): boolean => {
    if (id === sujetId) return true;
    if (visites.has(id)) return false;
    visites.add(id);
    return (graphe.get(id) ?? []).some(atteintSujet);
  };
  return !prerequis.some(atteintSujet);
}

export function prerequisNonTermines(sujetId: string, liens: LienDependance[], faits: ReadonlySet<string>): string[] {
  return liens.filter((lien) => lien.sujetId === sujetId && !faits.has(lien.prerequisId)).map((lien) => lien.prerequisId);
}
