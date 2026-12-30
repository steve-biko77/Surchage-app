"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import JournalArchive from "../JournalArchive";
import type { IdeeNote, Livre } from "@/lib/domain/bibliotheque";
import Idees from "./Idees";

// three.js ne se charge que si l'on ouvre la bibliothèque.
const Bibliotheque = dynamic(() => import("./Bibliotheque"), { ssr: false, loading: () => <div className="biblio-attente" aria-label="La bibliothèque s’allume" /> });
type Vue = "bibliotheque" | "idees" | "chronique";
const VUES: [Vue, string][] = [["bibliotheque", "Bibliothèque"], ["idees", "Idées"], ["chronique", "Chronique"]];

export default function NotesClient({ livres, idees, entrees, aujourdHui, vueInitiale }: {
  livres: Livre[]; idees: IdeeNote[]; entrees: React.ComponentProps<typeof JournalArchive>["entrees"]; aujourdHui: string; vueInitiale: Vue;
}) {
  const [vue, setVue] = useState<Vue>(vueInitiale);
  const aller = (v: Vue) => { setVue(v); window.history.replaceState(null, "", v === "bibliotheque" ? "/journal" : `/journal?vue=${v}`); };
  return (
    <>
      <div className="notes-vues" role="tablist" aria-label="Vues des notes">
        {VUES.map(([v, nom]) => <button key={v} type="button" role="tab" id={`vue-${v}`} aria-selected={vue === v} onClick={() => aller(v)}>{nom}{v === "idees" && idees.length > 0 && <small>{idees.length}</small>}</button>)}
      </div>
      <div role="tabpanel" aria-labelledby={`vue-${vue}`}>
        {vue === "bibliotheque" ? <Bibliotheque livres={livres} onIdees={() => aller("idees")} /> : vue === "idees" ? <Idees idees={idees} aujourdHui={aujourdHui} /> : <JournalArchive entrees={entrees} />}
      </div>
    </>
  );
}
