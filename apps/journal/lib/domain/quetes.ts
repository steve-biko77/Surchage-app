import type { LienDependance } from "./dependances";
import { appartientAuParcours, type ObjectifParcours, type TacheParcours } from "./parcours";

type Quete = TacheParcours & { date: string; heure: string | null };
export type ConseilQuete<T> = { tache: T; raisons: string[]; score: number };

export function classerQuetes<T extends Quete>(
  taches: readonly T[], options: { aujourdHui: string; objectifs: readonly ObjectifParcours[];
    objectifPrincipalId: string | null; bloquee: (id: string) => boolean; dependances?: readonly LienDependance[] }
): ConseilQuete<T>[] {
  const faites=new Set(taches.filter(t=>t.fait).map(t=>t.id));
  const pending=new Map(taches.filter(t=>!t.fait && !t.ignoree).map(t=>[t.id,t]));
  const debloque=new Set<string>();
  const parSujet=new Map<string,string[]>();
  for(const lien of options.dependances ?? []){
    parSujet.set(lien.sujetId,[...(parSujet.get(lien.sujetId) ?? []),lien.prerequisId]);
  }
  for(const [id,liens] of parSujet){
    if(!pending.has(id)) continue;
    const restants=liens.filter(p=>!faites.has(p));
    if(restants.length===1) debloque.add(restants[0]);
  }
  return taches.filter(t => !t.fait && !t.ignoree && t.date <= options.aujourdHui && !options.bloquee(t.id))
    .map(tache => {
      let score=0;
      const raisons:string[]=[];
      if(options.objectifPrincipalId && appartientAuParcours(tache.objectifId, options.objectifPrincipalId, options.objectifs)){
        score+=40; raisons.push("Avance ta quête principale");
      } else if(tache.objectifId){ score+=12; raisons.push("Liée à un objectif"); }
      if(tache.date < options.aujourdHui){ score+=18; raisons.push("Action à reprendre"); }
      if(tache.heure && tache.date===options.aujourdHui){ score+=8; raisons.push("Prévue à une heure précise"); }
      if(tache.tacheRecurrenteId){ score+=4; raisons.push("Entretient une routine"); }
      if(debloque.has(tache.id)){ score+=12; raisons.push("Debloque une autre mission"); }
      if(!raisons.length) raisons.push("Action disponible");
      return {tache,score,raisons};
    }).sort((a,b)=>b.score-a.score || a.tache.date.localeCompare(b.tache.date) ||
      (a.tache.heure ?? "99:99").localeCompare(b.tache.heure ?? "99:99") || a.tache.id.localeCompare(b.tache.id));
}
