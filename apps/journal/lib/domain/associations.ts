import type { Association } from "@/components/AssociationTable";
import { cheminObjectifs, disciplineDuParcours, type ObjectifParcours, type TacheParcours } from "./parcours";
import type { LienDependance } from "./dependances";

type Tache = TacheParcours & { texte: string; date: string };
type Routine = { id: string; texte: string; objectifId: string | null; disciplineId: string | null; actif: boolean };
type Discipline = { id: string; nom: string };

export function construireAssociations({ objectifs, taches, routines, disciplines, dependances, dependancesRoutines, depuis }: {
  objectifs: ObjectifParcours[]; taches: Tache[]; routines: Routine[]; disciplines: Discipline[];
  dependances: LienDependance[]; dependancesRoutines: LienDependance[]; depuis: string;
}): Association[] {
  const nomDiscipline = (id: string | null) => disciplines.find(d => d.id === id)?.nom ?? null;
  const deps = (id: string, liens: LienDependance[], options: { id: string; texte: string }[]) => liens
    .filter(l => l.sujetId === id).map(l => ({ id:l.prerequisId, texte:options.find(o => o.id === l.prerequisId)?.texte ?? "Étape liée" }));
  const effectif = (objectifId: string | null, disciplineId: string | null) => disciplineDuParcours({
    id:"", objectifId, disciplineId, tacheRecurrenteId:null, fait:false, ignoree:false
  }, objectifs);
  const goals: Association[] = objectifs.map(o => {
    const d = effectif(o.id, null);
    const lie = taches.some(t => t.objectifId === o.id && !t.ignoree) || routines.some(r => r.objectifId === o.id && r.actif) || objectifs.some(g => g.parentId === o.id);
    return { id:o.id, type:"objectif", nom:o.nom, lienObjectif:o.parentId, disciplineId:o.disciplineId,
      disciplineNom:nomDiscipline(d), prerequis:[], pistes:[...(!d ? ["Discipline à préciser"] : []), ...(!lie ? ["Aucune action ou étape liée"] : [])],
      href:"/objectifs", detail: o.parentId ? "Sous-objectif" : "Cap principal ou autonome" };
  });
  const actions: Association[] = taches.filter(t => !t.ignoree && (!t.fait || t.date >= depuis)).map(t => {
    const d = disciplineDuParcours(t, objectifs);
    return { id:t.id, type:"tache", nom:t.texte, lienObjectif:t.objectifId, disciplineId:t.disciplineId,
      disciplineNom:nomDiscipline(d), prerequis:deps(t.id,dependances,taches), routineId:t.tacheRecurrenteId,
      suggestions: !t.fait && !t.tacheRecurrenteId && !t.objectifId && d ? objectifs.filter(o => effectif(o.id,null) === d).slice(0,3).map(o => ({ id:o.id, nom:o.nom })) : [],
      pistes:t.fait ? [] : [...(!t.objectifId ? ["Objectif à envisager"] : []), ...(!d ? ["Discipline à préciser"] : [])],
      href:"/jour?date="+t.date, detail:`${t.date} · ${t.fait ? "Terminée" : t.tacheRecurrenteId ? "Occurrence de routine" : "À faire"}` };
  });
  const habitudes: Association[] = routines.map(r => {
    const d = effectif(r.objectifId,r.disciplineId);
    return { id:r.id, type:"routine", nom:r.texte, lienObjectif:r.objectifId, disciplineId:r.disciplineId,
      disciplineNom:nomDiscipline(d), prerequis:deps(r.id,dependancesRoutines,routines),
      suggestions:r.actif && !r.objectifId && d ? objectifs.filter(o => effectif(o.id,null) === d).slice(0,3).map(o => ({ id:o.id, nom:o.nom })) : [],
      pistes:r.actif ? [...(!r.objectifId ? ["Objectif à envisager"] : []), ...(!d ? ["Discipline à préciser"] : [])] : [],
      href:"/recurrentes", detail:r.actif ? "Routine active" : "Routine en pause" };
  });
  return [...goals, ...habitudes, ...actions.filter(a => a.detail.includes("À faire") || a.detail.includes("Occurrence de routine")), ...actions.filter(a => a.detail.includes("Terminée"))];
}
