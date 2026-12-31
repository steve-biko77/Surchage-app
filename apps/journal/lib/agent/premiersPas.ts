/** Les premiers pas préparés d'un projet : l'acolyte choisit, il n'invente pas. */
export type Depart = { objectif: string; tache: string; routine?: string; jours?: number[] };
const TOUS = [1, 2, 3, 4, 5, 6, 7], TROIS = [1, 3, 5];
const maj = (s: string) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
/** « le piano » → « Piano ». */
const nu = (s: string) => maj(s.replace(/^(le|la|les|un|une|du|de la|des|au|aux|à la|à|en)\s+/i, "").replace(/^(l|d)['’]\s?/i, ""));
const sur = (s: string) => (/^(le|la|les|un|une|mon|ma|mes)\s|^l['’]/i.test(s) ? s : /^(du|de la|des)\s/i.test(s) ? s.replace(/^du\s/i, "le ").replace(/^de la\s/i, "la ").replace(/^des\s/i, "les ") : `« ${s} »`);

const CAS: [RegExp, (s: string) => Omit<Depart, "objectif">][] = [
  [/permis|auto.?ecole|conduire/, () => ({ tache: "Comparer deux auto-écoles et leurs prix", routine: "Code de la route, 20 min", jours: TOUS })],
  [/fumer|sucre|procrastin|alcool/, () => ({ tache: "Noter les moments où l’envie arrive", routine: "Une journée sans, je la coche", jours: TOUS })],
  [/perdre .*(kilo|kg|poids)|mieux manger|muscl/, () => ({ tache: "Prendre rendez-vous avec un médecin ou un diététicien pour partir sur de bonnes bases", routine: "Bouger 30 min", jours: TROIS })],
  [/marathon|courir|course a pied|\bkm\b/, () => ({ tache: "Trouver un plan d’entraînement pour débuter", routine: "Course à pied, 30 min", jours: TROIS })],
  [/livre|roman|ecrire/, () => ({ tache: "Écrire le résumé en une page", routine: "Écrire 20 min", jours: TOUS })],
  [/entreprise|boite|site|appli|business/, () => ({ tache: "Décrire l’idée en une page : pour qui, quel problème", routine: "Avancer dessus 45 min", jours: TROIS })],
  [/job|stage|travail|emploi|developpeur/, () => ({ tache: "Mettre mon CV à jour", routine: "Répondre à une offre", jours: [1, 2, 3, 4, 5] })],
  [/appart|maison|demenag/, () => ({ tache: "Fixer mon budget et mes trois critères", routine: "Regarder les nouvelles annonces", jours: TOUS })],
  [/economis|argent|epargn|rembours|pret|investir|bourse|trading/, () => ({ tache: "Lister ce qui entre et ce qui sort chaque mois", routine: "Noter mes dépenses", jours: TOUS })],
  [/examen|bac|brevet|toeic|diplome|etudes|maths/, () => ({ tache: "Lister les chapitres à revoir", routine: "Révisions, 30 min", jours: TOUS })],
  [/voyag|tour du monde/, () => ({ tache: "Estimer le budget et choisir les dates", routine: "Mettre de côté pour le voyage", jours: [1] })],
  [/sport/, () => ({ tache: "Choisir un sport et un créneau dans ma semaine", routine: "Sport, 30 min", jours: TROIS })],
  [/organis/, () => ({ tache: "Vider ma tête : tout noter au même endroit", routine: "Préparer ma journée, 5 min", jours: TOUS })],
];

export function premiersPas(mots: string[], brut: string): Depart {
  const t = mots.join(" ").replace(/ ' /g, "'"), dit = brut.replace(/\s+/g, " ").trim();
  // « me remettre à la guitare », « m'améliorer en anglais », « progresser aux échecs »
  const sujet = dit.replace(/^(savoir|apprendre|maîtriser|maitriser|me (re)?mett(re|e|ais) (à|a|au|aux|en)?|m['’]améliorer (en|au|à)|progresser (en|aux?|à)|me lance(r)? (dans)?|devenir bon (en|aux?))\s*/i, "").replace(/^(à|a)\s+(?=\p{L}+(er|ir|re)\b)/iu, "").trim() || dit;
  const verbe = /^\p{L}+(er|ir|re)\b/iu.test(sujet), apprend = /^(apprendre|savoir|maitriser|me remett|me mett|m'ameliorer|progresser|me lance)/.test(t);
  const cas = CAS.find(([r]) => r.test(t)); if (cas && !(apprend && !/(conduire|courir|course a pied|sport|investir|bourse|trading|maths|organis)/.test(t))) return { objectif: dit, ...cas[1](sujet) };
  if (apprend) return { objectif: dit, tache: verbe ? `Chercher comment débuter : ${sujet}` : `Me documenter sur ${sur(sujet)}`, routine: `${nu(sujet)}, 15 min`, jours: TOUS };
  return { objectif: dit, tache: `Écrire les trois premières étapes : ${sujet}`, routine: `Avancer 20 min : ${sujet}`, jours: TROIS };
}
