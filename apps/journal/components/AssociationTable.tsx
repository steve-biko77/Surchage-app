"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { showToast } from "@/lib/toast";
import DependancesEditor, { type OptionDependance } from "./DependancesEditor";

export type Association = {
  id: string; type: "objectif" | "tache" | "routine"; nom: string;
  lienObjectif: string | null; disciplineId: string | null; disciplineNom: string | null;
  prerequis: OptionDependance[]; pistes: string[]; href: string; detail: string;
  suggestions?: { id: string; nom: string }[]; routineId?: string | null;
};
type Option = { id: string; nom: string };

export default function AssociationTable({ rows, objectifs, disciplines, taches, routines }: {
  rows: Association[]; objectifs: Option[]; disciplines: Option[]; taches: OptionDependance[]; routines: OptionDependance[];
}) {
  const router = useRouter();
  const [filtre, setFiltre] = useState<"tous" | Association["type"]>("tous");
  const [pistesSeules, setPistesSeules] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [busy, setBusy] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [limite, setLimite] = useState(12);
  const visibles = rows.filter(r => (filtre === "tous" || r.type === filtre) && (!pistesSeules || r.pistes.length > 0) &&
    `${r.nom} ${r.disciplineNom ?? ""}`.toLocaleLowerCase("fr").includes(recherche.toLocaleLowerCase("fr")));
  async function modifier(row: Association, champ: "parentId" | "objectifId" | "disciplineId", value: string) {
    const endpoint = row.type === "objectif" ? "objectifs" : row.type === "tache" ? "taches" : "taches-recurrentes";
    setBusy(row.id);
    try {
      const r = await fetch(`/api/${endpoint}/${row.id}`, { method:"PATCH", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ [champ]:value || null }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "Modification impossible");
      showToast("Association enregistrée"); router.refresh();
    } catch (e) { showToast(e instanceof Error ? e.message : "Modification impossible"); }
    finally { setBusy(""); }
  }
  return <div className="association-table">
    <p className="association-help">Les liens sont modifiables ici. Les suggestions utilisent la discipline commune et restent à valider. Une occurrence se modifie seule. Pour les suivantes, ouvre la routine.</p>
    <div className="association-filters">
      <label>Afficher <select value={filtre} onChange={e => { setFiltre(e.target.value as typeof filtre); setLimite(12); }}>
        <option value="tous">Tout</option><option value="objectif">Objectifs</option><option value="tache">Tâches</option><option value="routine">Routines</option>
      </select></label>
      <label>Recherche <input value={recherche} onChange={e => { setRecherche(e.target.value); setLimite(12); }} placeholder="Nom ou discipline"/></label>
      <label className="association-check"><input type="checkbox" checked={pistesSeules} onChange={e => { setPistesSeules(e.target.checked); setLimite(12); }}/> Pistes d’amélioration</label>
      <span>{visibles.length} éléments</span>
    </div>
    <div className="association-rows">
      <div className="association-columns" aria-hidden="true"><span>Élément</span><span>Objectif</span><span>Discipline</span><span>Prérequis</span><span>Pistes</span></div>
      {visibles.slice(0,limite).map(row => {
        const key = row.type+row.id;
        const objectif = objectifs.find(o => o.id === row.lienObjectif);
        return <article className="association-row" id={row.type === "routine" ? `association-routine-${row.id}` : undefined} key={key}>
          <div className="association-name"><span>{row.type === "objectif" ? "Objectif" : row.type === "tache" ? "Tâche" : "Routine"}</span>
            <strong>{row.nom}</strong><small>{row.detail}</small></div>
          <div><label>{row.type === "objectif" ? "Objectif parent" : "Objectif lié"}
            <select disabled={busy===row.id} value={row.lienObjectif ?? ""} onChange={e => modifier(row,row.type==="objectif" ? "parentId" : "objectifId",e.target.value)}>
              <option value="">Aucun</option>{objectifs.filter(o => o.id !== row.id).map(o => <option key={o.id} value={o.id}>{o.nom}</option>)}
            </select></label></div>
          <div><label>Discipline directe
            <select disabled={busy===row.id} value={row.disciplineId ?? ""} onChange={e => modifier(row,"disciplineId",e.target.value)}>
              <option value="">Héritée / aucune</option>{disciplines.map(d => <option key={d.id} value={d.id}>{d.nom}</option>)}
            </select></label>{!row.disciplineId && row.disciplineNom && <small>Héritée · {row.disciplineNom}</small>}</div>
          <div className="association-deps"><small>Prérequis</small>
            {row.type === "objectif" ? <span>Hiérarchie d’objectifs</span> : row.prerequis.length ?
              row.prerequis.map(p => <span key={p.id}>{p.texte}</span>) : <span>Ordre libre</span>}
          </div>
          <div className="association-pistes">{row.pistes.length ? row.pistes.map(p => <span key={p}>{p}</span>) : <small>Aucune piste proposée</small>}
            {row.suggestions?.map(s => <button key={s.id} type="button" disabled={busy===row.id} onClick={() => modifier(row,"objectifId",s.id)}>Lier à {s.nom}</button>)}
          </div>
          <div className="association-actions"><a href={row.href}>Ouvrir ↗</a>
            {row.routineId && <button type="button" onClick={() => {
              const routine = rows.find(r => r.type === "routine" && r.id === row.routineId);
              if (!routine) return;
              setFiltre("routine"); setRecherche(routine.nom); setPistesSeules(false); setLimite(12);
              requestAnimationFrame(() => document.getElementById(`association-routine-${routine.id}`)?.scrollIntoView({block:"center"}));
            }}>Voir la routine</button>}
            {row.type !== "objectif" && <button type="button" aria-expanded={expanded===key} onClick={() => setExpanded(expanded===key ? null : key)}>Modifier l’ordre</button>}</div>
          {expanded===key && row.type !== "objectif" && <div className="association-editor">
            <DependancesEditor key={key+row.prerequis.map(p=>p.id).join(",")} id={row.id} type={row.type==="tache" ? "taches" : "taches-recurrentes"}
              options={row.type==="tache" ? taches : routines} selection={row.prerequis.map(p=>p.id)}/>
          </div>}
          {objectif && <span className="sr-only">Lié à {objectif.nom}</span>}
        </article>;
      })}
      {!visibles.length && <p>Aucun élément ne correspond à ces filtres.</p>}
      {visibles.length > limite && <button className="association-more" type="button" onClick={() => setLimite(n => n+12)}>Afficher plus · {Math.min(12,visibles.length-limite)} éléments</button>}
    </div>
  </div>;
}