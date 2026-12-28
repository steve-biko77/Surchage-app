import Link from "next/link";

type Goal = { id: string; nom: string; parentId: string | null; disciplineId: string | null };
type Action = { objectifId: string | null; fait: boolean; ignoree: boolean };
type Routine = { objectifId: string | null; actif: boolean };

export default function ParcoursObjectifs({ objectifs, taches, routines, disciplines }: {
  objectifs: Goal[]; taches: Action[]; routines: Routine[]; disciplines: { id: string; nom: string }[];
}) {
  if (!objectifs.length) return null;
  const ids = new Set(objectifs.map(o => o.id));
  const racines = objectifs.filter(o => !o.parentId || !ids.has(o.parentId));
  function branche(o: Goal, vus: Set<string>, discipline: string | null): React.ReactNode {
    if (vus.has(o.id)) return null;
    const suivants = new Set(vus); suivants.add(o.id);
    const d = o.disciplineId ?? discipline;
    const enfants = objectifs.filter(g => g.parentId === o.id);
    const actions = taches.filter(t => t.objectifId === o.id && !t.ignoree);
    const habitudes = routines.filter(r => r.objectifId === o.id && r.actif);
    return <li key={o.id}><div className="parcours-goal">
      <span className="parcours-marker" aria-hidden="true">✦</span>
      <div><strong>{o.nom}</strong><small>{disciplines.find(x => x.id === d)?.nom ?? "Sans discipline"} · {actions.filter(t => t.fait).length}/{actions.length} actions · {habitudes.length} routines actives</small></div>
      <Link href={`/jour?objectif=${o.id}`}>Ajouter une action ↗</Link>
      <Link href={`/recurrentes?objectif=${o.id}`}>Créer une routine ↗</Link>
    </div>{enfants.length > 0 && <ul>{enfants.map(g => branche(g, suivants, d))}</ul>}</li>;
  }
  return <section className="parcours-map" aria-labelledby="parcours-title">
    <div><span className="parcours-eyebrow">CARTE DES PARCOURS</span><h2 id="parcours-title">Du cap aux actions</h2>
      <p>Les sous-objectifs précisent le cap. Les actions le font avancer et les routines entretiennent le rythme.</p></div>
    <ul>{racines.map(o => branche(o, new Set(), null))}</ul>
  </section>;
}
