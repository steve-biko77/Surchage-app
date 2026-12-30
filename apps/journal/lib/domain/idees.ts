export const LONGUEUR_IDEE_MAX = 4000;
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function preparerIdee(texte: unknown): { texte: string } | { erreur: string } {
  if (typeof texte !== "string" || !texte.trim()) return { erreur: "Écris ton idée d’abord." };
  const propre = texte.replace(/\r\n/g, "\n").trim();
  return propre.length > LONGUEUR_IDEE_MAX ? { erreur: `Garde l’idée sous ${LONGUEUR_IDEE_MAX} caractères.` } : { texte: propre };
}
export const estId = (id: string) => UUID.test(id);
/** La première ligne sert de titre, et de nom de tâche quand l'idée est lancée. */
export function titreIdee(texte: string, max = 120): string {
  const ligne = texte.trim().split("\n")[0].trim();
  return ligne.length > max ? `${ligne.slice(0, max - 1).trimEnd()}…` : ligne;
}
