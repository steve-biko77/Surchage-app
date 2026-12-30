/** Règles de création d'une discipline. Pures : testées sans base ni réseau. */

/** Teintes proposées à la création, choisies pour rester lisibles sur fond clair comme sur fond nuit. */
export const COULEURS_DISCIPLINE = [
  "#22c55e", "#0ea98f", "#2f8fe5", "#6d6ff0", "#b45cf0", "#e8559a", "#ef6a4c", "#f5a524",
] as const;

export const LONGUEUR_NOM_MAX = 32;

const EMOJIS: Array<[RegExp, string]> = [
  [/trading|bourse|invest/i, "📈"],
  [/sport|fitness|muscu|course|courir|sant[eé]/i, "🏋️"],
  [/duolingo|langue|anglais|espagnol/i, "🗣️"],
  [/[eé]checs|chess/i, "♟️"],
  [/code|programm|\bdev\b/i, "💻"],
  [/finance|budget|argent|[eé]pargne/i, "💰"],
  [/cours|[eé]tud|formation|r[eé]vis/i, "🎓"],
  [/lecture|livre|lire/i, "📚"],
  [/m[eé]dit|respir|calme|yoga/i, "🧘"],
  [/sommeil|dormir|dodo|coucher/i, "🌙"],
  [/\beau\b|hydrat/i, "💧"],
  [/musique|guitare|piano|chant/i, "🎵"],
  [/[eé]cri|journal/i, "✍️"],
  [/dessin|peint|photo/i, "🎨"],
];

export function emojiPour(nom: string): string {
  return EMOJIS.find(([motif]) => motif.test(nom))?.[1] ?? "🎯";
}

const normaliser = (nom: string) => nom.trim().replace(/\s+/g, " ");
const cle = (nom: string) => normaliser(nom).toLocaleLowerCase("fr-FR").normalize("NFD").replace(/\p{M}/gu, "");

export type NouvelleDiscipline = { nom: string; couleur: string; icone: string };
export type ResultatCreation = { ok: true; valeur: NouvelleDiscipline } | { ok: false; erreur: string };

export function preparerDiscipline(entree: { nom?: unknown; couleur?: unknown }, nomsExistants: string[]): ResultatCreation {
  const nom = typeof entree.nom === "string" ? normaliser(entree.nom) : "";
  if (!nom) return { ok: false, erreur: "Donne un nom à ta discipline." };
  if (nom.length > LONGUEUR_NOM_MAX) return { ok: false, erreur: `${LONGUEUR_NOM_MAX} caractères maximum.` };
  if (nomsExistants.some((existant) => cle(existant) === cle(nom))) {
    return { ok: false, erreur: `« ${nom} » existe déjà.` };
  }
  const couleur = typeof entree.couleur === "string" && /^#[0-9a-f]{6}$/i.test(entree.couleur)
    ? entree.couleur.toLowerCase()
    : COULEURS_DISCIPLINE[2];
  return { ok: true, valeur: { nom, couleur, icone: emojiPour(nom) } };
}
