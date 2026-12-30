/** Ce qu'une routine cochée ajoute à son objectif. */
export type ObjectifApport = { type: string; unite: string | null; sens: string | null };

/** Une quantité valable, ou null. Les minutes sont entières : la colonne qui les reçoit l'est aussi. */
export function lireApport(brut: unknown, type: string): number | null {
  if (brut === null || brut === undefined || brut === "") return null;
  const n = typeof brut === "number" ? brut : Number(String(brut).replace(",", "."));
  if (!Number.isFinite(n) || n <= 0 || n > 100000) return null;
  const arrondi = type === "temps" ? Math.round(n) : Math.round(n * 100) / 100;
  return arrondi > 0 ? arrondi : null;
}

/** Variation à appliquer : un objectif « à faire baisser » (un poids, un chrono) avance en diminuant. */
export function variation(objectif: Pick<ObjectifApport, "type" | "sens">, apport: number): { champ: "minutes" | "valeur"; delta: number } {
  if (objectif.type === "temps") return { champ: "minutes", delta: Math.round(apport) };
  return { champ: "valeur", delta: objectif.sens === "decroissant" ? -apport : apport };
}

export function uniteApport(objectif: Pick<ObjectifApport, "type" | "unite">): string {
  return objectif.type === "temps" ? "min" : objectif.unite?.trim() || "unité";
}

export function libelleApport(objectif: ObjectifApport, apport: number): string {
  return `${objectif.type !== "temps" && objectif.sens === "decroissant" ? "−" : "+"}${apport.toLocaleString("fr-FR")} ${uniteApport(objectif)}`;
}
