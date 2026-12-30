/** La bibliothèque : les notes de la personne, reliées. Aucun livre n'est inventé. */
export type EntreeNote = { date: string; texte: string; type: "jour" | "checkin"; label: string; couleur?: string };
export type IdeeNote = { id: string; texte: string; lanceeLe: string | null; date: string };
export type Bloc = { surtitre: string; texte: string; date: string };
export type Livre = {
  id: string; genre: "mois" | "discipline" | "idees"; titre: string; sousTitre: string; couleur: string;
  blocs: Bloc[]; signes: number; ordre: string; deFace: boolean;
  /** Jours du mois qui ont une trace : c'est le motif de la couverture. */
  jours?: { total: number; ecrits: number[] };
};
export type Rangement = "temps" | "couleur" | "epaisseur";

/** Toiles de reliure, une par mois : de l'hiver aux moissons. */
const TOILES = ["#2c4257", "#4a5a6e", "#5d7350", "#7c8f4e", "#b5a14c", "#d49a3a", "#c9702f", "#b04a2c", "#8c3a30", "#6d3238", "#4d3346", "#28384c"];
const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const jourLong = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

export function relier(entrees: EntreeNote[], idees: IdeeNote[], disciplines: { nom: string; couleur: string }[], aujourdHui: string): Livre[] {
  const parMois = new Map<string, EntreeNote[]>();
  const [an, mois] = aujourdHui.split("-").map(Number);
  // Les douze derniers mois ont toujours leur volume, même vierge.
  for (let i = 11; i >= 0; i--) parMois.set(new Date(Date.UTC(an, mois - 1 - i, 1)).toISOString().slice(0, 7), []);
  for (const e of entrees) {
    if (!e.texte.trim()) continue;
    const cle = e.date.slice(0, 7);
    if (!parMois.has(cle)) parMois.set(cle, []);
    parMois.get(cle)!.push(e);
  }
  const signes = (b: Bloc[]) => b.reduce((n, x) => n + x.texte.length, 0);
  const chrono = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date);

  const volumes: Livre[] = [...parMois].sort(([a], [b]) => a.localeCompare(b)).map(([cle, notes]) => {
    const m = Number(cle.slice(5)) - 1, annee = Number(cle.slice(0, 4));
    const blocs = [...notes].sort((a, b) => chrono(a, b) || (a.type === "jour" ? -1 : 1))
      .map((e) => ({ date: e.date, texte: e.texte.trim(), surtitre: e.type === "jour" ? jourLong(e.date) : `${jourLong(e.date)} · ${e.label}` }));
    return {
      id: `mois-${cle}`, genre: "mois", titre: MOIS[m], sousTitre: String(annee), couleur: TOILES[m], blocs, signes: signes(blocs), ordre: cle,
      deFace: cle === aujourdHui.slice(0, 7),
      jours: { total: new Date(Date.UTC(annee, m + 1, 0)).getUTCDate(), ecrits: [...new Set(notes.map((e) => Number(e.date.slice(8))))].sort((a, b) => a - b) },
    };
  });
  const carnets: Livre[] = disciplines.map((d) => {
    const blocs = entrees.filter((e) => e.type === "checkin" && e.label === d.nom && e.texte.trim()).sort(chrono)
      .map((e) => ({ date: e.date, texte: e.texte.trim(), surtitre: jourLong(e.date) }));
    return { id: `discipline-${d.nom}`, genre: "discipline", titre: d.nom, sousTitre: "Carnet", couleur: d.couleur, blocs, signes: signes(blocs), ordre: `~${d.nom}`, deFace: true };
  });
  const blocs = [...idees].sort(chrono).map((i) => ({ date: i.date, texte: i.texte, surtitre: i.lanceeLe ? `${jourLong(i.date)} · lancée` : jourLong(i.date) }));
  return [...volumes, { id: "idees", genre: "idees", titre: "Idées", sousTitre: "Carnet d’étincelles", couleur: "#e8953c", blocs, signes: signes(blocs), ordre: "}", deFace: true }, ...carnets];
}

export function resume(l: Livre): string {
  if (l.genre === "idees") return l.blocs.length ? pluriel(l.blocs.length, "idée") : "Encore vierge";
  return l.blocs.length ? `${pluriel(l.blocs.length, "note")} sur ${pluriel(new Set(l.blocs.map((b) => b.date)).size, "jour")}` : "Encore vierge";
}

const plat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr-FR");
export function correspond(l: Livre, recherche: string): boolean {
  const mots = plat(recherche).split(/\s+/).filter(Boolean);
  if (!mots.length) return true;
  const tout = plat([l.titre, l.sousTitre, ...l.blocs.map((b) => `${b.surtitre} ${b.texte}`)].join(" "));
  return mots.every((m) => tout.includes(m));
}

function teinte(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  if (!d) return 999;
  const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h * 60;
}
export function ranger(livres: Livre[], par: Rangement): Livre[] {
  const l = [...livres];
  if (par === "couleur") return l.sort((a, b) => teinte(a.couleur) - teinte(b.couleur) || a.ordre.localeCompare(b.ordre));
  if (par === "epaisseur") return l.sort((a, b) => b.signes - a.signes || a.ordre.localeCompare(b.ordre));
  return l.sort((a, b) => (a.ordre < b.ordre ? -1 : a.ordre > b.ordre ? 1 : 0));
}
