/** Les mots qui tombent à l'ouverture : d'abord ceux de la personne, puis des citations du domaine public. */
export type MotOuverture = { texte: string; source: string; genre: "note" | "idee" | "citation"; couleur?: string };

export const CITATIONS: MotOuverture[] = ([
  ["Rien ne sert de courir ; il faut partir à point.", "La Fontaine"],
  ["Patience et longueur de temps font plus que force ni que rage.", "La Fontaine"],
  ["Aide-toi, le Ciel t’aidera.", "La Fontaine"],
  ["Travaillez, prenez de la peine.", "La Fontaine"],
  ["Vingt fois sur le métier remettez votre ouvrage.", "Boileau"],
  ["Hâtez-vous lentement.", "Boileau"],
  ["Il faut cultiver notre jardin.", "Voltaire"],
  ["À vaincre sans péril, on triomphe sans gloire.", "Corneille"],
  ["Le cœur a ses raisons que la raison ne connaît point.", "Pascal"],
  ["Un voyage de mille lieues commence par un pas.", "Lao Tseu"],
  ["Petit à petit, l’oiseau fait son nid.", "Proverbe"],
  ["Goutte à goutte, l’eau creuse la pierre.", "Proverbe"],
  ["C’est en forgeant qu’on devient forgeron.", "Proverbe"],
  ["Les petits ruisseaux font les grandes rivières.", "Proverbe"],
  ["Qui va lentement va sûrement.", "Proverbe"],
  ["Après la pluie, le beau temps.", "Proverbe"],
  ["Tomber sept fois, se relever huit.", "Proverbe japonais"],
  ["Vouloir, c’est pouvoir.", "Proverbe"],
  ["Paris ne s’est pas fait en un jour.", "Proverbe"],
  ["À cœur vaillant, rien d’impossible.", "Jacques Cœur"],
] as const).map(([texte, source]) => ({ texte, source, genre: "citation" }));

const LONGUEUR = 120;
export function abreger(texte: string, max = LONGUEUR): string {
  const t = texte.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const coupe = t.slice(0, max - 1), fin = coupe.lastIndexOf(" ");
  return `${(fin > max * 0.6 ? coupe.slice(0, fin) : coupe).replace(/[\s,;:.]+$/, "")}…`;
}

export function melanger<T>(liste: readonly T[], alea: () => number = Math.random): T[] {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

/** Tire le prochain mot, sans répétition : deux fois sur trois un mot à soi, tant qu'il en reste. */
export function piocher(siens: MotOuverture[], citations: MotOuverture[], rang: number): MotOuverture | null {
  const aSoi = siens.length > 0 && (rang % 3 !== 2 || citations.length === 0);
  return (aSoi ? siens : citations).shift() ?? siens.shift() ?? null;
}

/** Instants de chute (s) : espacés d'abord, puis de plus en plus serrés. */
export function chutes(n: number, debut = 0.5, duree = 3.5): number[] {
  return Array.from({ length: n }, (_, i) => debut + duree * Math.pow(n > 1 ? i / (n - 1) : 0, 0.6));
}
