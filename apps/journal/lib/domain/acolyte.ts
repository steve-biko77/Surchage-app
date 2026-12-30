/** Ce que l'acolyte dit pendant le rituel. Règles fixes : aucune phrase n'invente une donnée. */
export type SuiviAcolyte = { nom: string; fait: boolean; serie: number };

const nb = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

export function paroleAcolyte({ suivis, heure, derniere, panne, ajout }: {
  suivis: SuiviAcolyte[]; heure: number | null; derniere?: string | null; panne?: boolean; ajout?: boolean;
}): string {
  if (panne) return "Ça n’est pas parti. Touche l’orbe pour réessayer.";
  if (ajout) return "Donne-lui un nom, je lui trouve une place.";
  if (!suivis.length) return "Allume ta première discipline, je prends vie avec elle.";
  const restantes = suivis.filter((s) => !s.fait);
  if (!restantes.length) return "Tout est allumé. Tu peux souffler.";

  const faite = suivis.find((s) => s.nom === derniere && s.fait);
  if (faite) return `${faite.nom}, ${faite.serie > 1 ? `${faite.serie} jours de suite` : "c’est lancé"}. Encore ${restantes.length}.`;

  // La plus longue série encore ouverte : c'est elle qu'on perdrait ce soir.
  const enJeu = restantes.reduce((a, b) => (b.serie > a.serie ? b : a));
  if (heure !== null && heure >= 21) {
    return enJeu.serie > 1 ? `Avant minuit : ${enJeu.nom} tient depuis ${enJeu.serie} jours.` : `Encore ${nb(restantes.length, "discipline")} avant minuit, si tu veux.`;
  }
  if (enJeu.serie > 1) return `${enJeu.nom} tient depuis ${enJeu.serie} jours. On continue ?`;
  return restantes.length === suivis.length ? "Par quoi on commence ?" : `Encore ${nb(restantes.length, "discipline")}.`;
}
