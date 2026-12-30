// Aperçu de la bibliothèque, sans base : notes inventées pour juger l'étagère
// remplie. La reliure passe par la vraie fonction du domaine. Aucun lien n'y mène.
import NotesClient from "@/components/bibliotheque/NotesClient";
import { relier, type EntreeNote } from "@/lib/domain/bibliotheque";

export const metadata = { title: "Aperçu — Bibliothèque", robots: { index: false } };
const AUJ = "2026-12-30";
const DISC = [{ nom: "Duolingo", couleur: "#22c55e" }, { nom: "Échecs", couleur: "#1d6fd0" }, { nom: "Sport", couleur: "#e0533d" }, { nom: "Trading", couleur: "#8b5cf6" }];
const PHRASES = [
  "Réveil avant le jour. J’ai marché jusqu’au canal, sans téléphone, et l’idée est venue toute seule au retour.",
  "Journée lente. Je n’ai fait que la moitié de ce que j’avais prévu, mais la moitié qui comptait.",
  "J’ai compris pourquoi je bloquais : je voulais que ce soit beau avant que ce soit vrai.",
  "Longue discussion ce soir. On oublie vite à quel point parler remet les choses à leur taille.",
  "Rien d’extraordinaire. Juste une journée tenue, et c’est exactement ce que je voulais apprendre à faire.",
  "Fatigué, mais fier. J’ai tenu la série alors que tout me disait de laisser tomber pour ce soir.",
];
const SEANCES: Record<string, string[]> = {
  Duolingo: ["Le subjonctif commence à rentrer.", "Trois leçons dans le métro."],
  "Échecs": ["Sicilienne, variante Najdorf. J’ai perdu un pion trop tôt.", "Finale de tours gagnée, enfin sans paniquer."],
  Sport: ["Cinq kilomètres, dont le dernier plus vite que le premier.", "Jambes lourdes, séance courte mais faite."],
  Trading: ["Aucune position. Savoir ne rien faire est aussi un travail.", "Stop respecté, plan respecté."],
};

export default function Apercu() {
  const entrees: EntreeNote[] = [];
  for (let i = 0; i < 364; i++) {
    const date = new Date(Date.UTC(2026, 11, 30 - i)).toISOString().slice(0, 10), h = (i * 7919) % 97, mois = Number(date.slice(5, 7));
    if (h < 18 + mois * 4) entrees.push({ date, texte: `${PHRASES[h % 6]} ${h % 3 ? PHRASES[(h + 2) % 6] : ""}`.trim(), type: "jour", label: "Note du jour" });
    const d = DISC[h % 4]; if (h > 62) entrees.push({ date, texte: SEANCES[d.nom][i % 2], type: "checkin", label: d.nom, couleur: d.couleur });
  }
  const idees = [
    { id: "a", texte: "Une appli où chaque habitude est une lumière\nSi j’arrête, elle baisse. Si je reviens, elle remonte. Jamais de punition.", lanceeLe: null, date: "2026-12-29" },
    { id: "b", texte: "Relire les notes du même jour, un an plus tôt", lanceeLe: "2026-12-28", date: "2026-12-27" },
    { id: "c", texte: "Un livre par personne importante\nCe qu’elle m’a appris, et quand.", lanceeLe: null, date: "2026-12-20" },
  ];
  return (
    <>
      <header className="page-head"><div><h1 className="page-title">Notes</h1><p className="page-sub">Aperçu avec des notes inventées : rien ici n’est enregistré.</p></div></header>
      <NotesClient livres={relier(entrees, idees, DISC, AUJ)} idees={idees} entrees={[...entrees]} aujourdHui={AUJ} vueInitiale="bibliotheque" />
    </>
  );
}
