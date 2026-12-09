export const dynamic = "force-dynamic";
export const metadata = { title: "Titres & trophées — Productivity" };

import Link from "next/link";
import { objectifsRepository, tachesRepository } from "@/lib/adapters/repositories";

const titres = ["Éclaireur libre", "Faiseur de cap", "Artisan du rythme", "Bâtisseur d’élan", "Architecte de ses jours", "Pilote de son temps", "Cartographe des possibles", "Gardien de son élan", "Maître de son système", "Légende en mouvement"];
const titre = (niveau: number) => {
  const cycle = Math.floor((niveau - 1) / titres.length) + 1;
  return `${titres[(niveau - 1) % titres.length]}${cycle > 1 ? ` · cycle ${cycle}` : ""}`;
};
const xpPour = (t: { fait: boolean; objectifId: string | null; disciplineId: string | null; heure: string | null }, disciplineLiee: boolean) =>
  t.fait ? 25 + (t.objectifId ? 15 : 0) + (t.disciplineId || disciplineLiee ? 10 : 0) + (t.heure ? 5 : 0) : 0;
const progressionObjectif = (g: { type: string; heuresCible: number | null; minutesInvesties: number; valeurDepart: number | null; valeurCible: number | null; valeurActuelle: number | null; sens: string | null }) => {
  if (g.type === "temps") return g.heuresCible ? Math.min(100, g.minutesInvesties / (g.heuresCible * 60) * 100) : 0;
  const start = g.valeurDepart ?? 0, target = g.valeurCible ?? 0, current = g.valeurActuelle ?? start;
  const delta = Math.abs(target - start);
  return delta ? Math.min(100, Math.max(0, ((g.sens === "decroissant" ? start - current : current - start) / delta) * 100)) : 0;
};

export default async function RealisationsPage() {
  const [tasks, goals] = await Promise.all([tachesRepository.toutes(), objectifsRepository.all()]);
  const goalById = new Map(goals.map((g) => [g.id, g]));
  const completed = tasks.filter((t) => t.fait);
  const xp = tasks.reduce((sum, t) => sum + xpPour(t, !!(t.objectifId && goalById.get(t.objectifId)?.disciplineId)), 0);
  const level = Math.floor(xp / 300) + 1;
  const inLevel = xp % 300;
  const goalActions = (goalId: string) => completed.filter((t) => t.objectifId === goalId);
  const trophies = [
    { icon: "⚡", name: "Premier pas", detail: "Ta première mission cochée.", actions: completed.slice().sort((a,b) => (a.faitA?.getTime() ?? Infinity) - (b.faitA?.getTime() ?? Infinity)).slice(0,1), unlocked: completed.length > 0 },
    { icon: "🧭", name: "Cap relié", detail: "Une action relie une tâche à un objectif.", actions: completed.filter((t) => !!t.objectifId), unlocked: completed.some((t) => !!t.objectifId) },
    { icon: "🌱", name: "Objectif en mouvement", detail: "Une discipline nourrit un objectif.", actions: completed.filter((t) => { const g = t.objectifId ? goalById.get(t.objectifId) : null; return !!(t.disciplineId || g?.disciplineId); }), unlocked: goals.some((g) => !!g.disciplineId) },
    ...goals.filter((g) => progressionObjectif(g) >= 100).map((g) => ({ icon: "🏆", name: `Cap atteint · ${g.nom}`, detail: "Objectif terminé selon sa progression actuelle.", actions: goalActions(g.id), unlocked: true })),
  ];
  const firstRank = Math.max(1, level - 11);
  return <main className="achievements-page">
    <header className="achievements-head"><Link href="/lobby">← Retour au lobby</Link><span className="lobby-overline">TON PARCOURS · TES TRACES</span><h1>Titres, trophées & souvenirs</h1><p>Chaque titre garde une trace de ton chemin. Les actions affichées viennent de tes tâches cochées; aucune date manquante n’est inventée.</p></header>
    <section className="achievement-rank"><div className="achievement-rank-mark">✦</div><div><span className="lobby-overline">TITRE EN COURS · NIVEAU {level}</span><h2>{titre(level)}</h2><p>{xp} XP gagnés · prochain titre : <strong>{titre(level + 1)}</strong></p><div className="achievement-track" role="progressbar" aria-label={`Progression vers ${titre(level + 1)}`} aria-valuemin={0} aria-valuemax={300} aria-valuenow={inLevel}><i style={{ width: `${Math.round(inLevel/300*100)}%` }} /></div><small>{inLevel} / 300 XP · encore {300-inLevel} XP</small></div></section>
    <section className="achievement-section"><span className="lobby-overline">TA LIGNE DE TITRES</span><h2>D’où tu pars, où tu vas</h2><div className="title-line">{Array.from({ length: level - firstRank + 1 }, (_,i) => firstRank + i).map((n) => <article key={n} className={`title-stop ${n === level ? "current" : "earned"}`}><span>{n < level ? "✓" : "✦"}</span><small>NIVEAU {n}</small><strong>{titre(n)}</strong><small>{n < level ? "Titre traversé" : `${inLevel}/300 XP vers la suite`}</small></article>)}</div><small className="achievement-foot">Affichage des 12 titres les plus récents pour garder la ligne lisible.</small></section>
    <section className="achievement-section"><span className="lobby-overline">TES TROPHÉES</span><h2>Les choses que tu as déjà construites</h2><div className="trophy-grid">{trophies.map((t) => <details className={`trophy-card ${t.unlocked ? "unlocked" : "locked"}`} key={t.name}><summary><span className="trophy-icon">{t.icon}</span><strong>{t.name}</strong><small>{t.detail}</small><b>{t.unlocked ? `${t.actions.length} action${t.actions.length === 1 ? "" : "s"} à revoir` : "À débloquer"}</b></summary><div className="trophy-actions">{t.actions.length ? t.actions.map((a) => <Link key={a.id} href={`/jour?date=${a.date}`}><span>✓</span>{a.texte}<small>{a.faitA ? a.faitA.toLocaleDateString("fr-FR") : "Date de réalisation non conservée"}</small></Link>) : <p>Aucune action associée pour l’instant.</p>}</div></details>)}</div></section>
    <p className="achievement-foot">XP déterminés comme au lobby : mission, lien à un objectif, discipline et horaire. Les trophées sont reconstruits à partir des données existantes.</p>
  </main>;
}
