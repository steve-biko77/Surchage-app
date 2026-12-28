import test from "node:test";
import assert from "node:assert/strict";
import { classerQuetes } from "./quetes";

const objectif={id:"o",nom:"Cap",parentId:null,disciplineId:null};
const base={id:"a",objectifId:null,disciplineId:null,tacheRecurrenteId:null,fait:false,ignoree:false,date:"2026-12-08",heure:null};
const options={aujourdHui:"2026-12-08",objectifs:[objectif],objectifPrincipalId:"o",bloquee:(id:string)=>id==="bloquee"};
test("priorise le cap et exclut les actions indisponibles",()=>{
  const result=classerQuetes([{...base,id:"bloquee"},{...base,id:"fin",fait:true},{...base,id:"futur",date:"2026-12-09"},{...base,id:"cap",objectifId:"o"},base],options);
  assert.deepEqual(result.map(r=>r.tache.id),["cap","a"]);
  assert.ok(result[0].raisons.includes("Avance ta quête principale"));
});
test("explique les routines et les actions à reprendre",()=>{
  const result=classerQuetes([{...base,date:"2026-12-07",tacheRecurrenteId:"r"}],options);
  assert.deepEqual(result[0].raisons,["Action à reprendre","Entretient une routine"]);
});

test("valorise une action qui debloque la prochaine etape",()=>{
  const result=classerQuetes([base,{...base,id:"b"},{...base,id:"suite"}],{
    ...options,dependances:[{sujetId:"suite",prerequisId:"b"}],bloquee:id=>id==="suite"
  });
  assert.equal(result[0].tache.id,"b");
  assert.ok(result[0].raisons.some(r=>r.includes("autre mission")));
});
