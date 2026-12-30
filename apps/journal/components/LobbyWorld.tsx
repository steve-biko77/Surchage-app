"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { disciplineColor } from "./DisciplineGlyph";
import { Foyer } from "./monde/Foyer";
import { RituelDuJour } from "./rituel/RituelDuJour";
import { lancerComete } from "./rituel/comete";
import { ArrowRight, Compass, Layers3, Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import type { BrancheCompetence } from "./LobbySkillTree";

type WorldProps = {
  branches: BrancheCompetence[]; chemin: string[]; titre: string; niveau: number; xp: number;
  prochainTitre: string; objectif: string | null; progression: number | null;
  etape: { texte: string; date: string; xp: number } | null;
};

const liens = [["/jour","Jour"],["/objectifs","Objectifs"],["/disciplines","Disciplines"],["/recurrentes","Routines"],["/journal","Notes"],["/realisations","Trophées"],["/rapport","Rapport"],["/semaine","Semaine"]];
export default function LobbyWorld({ branches, titre, niveau, xp, prochainTitre, objectif, progression, etape, chemin }: WorldProps) {
  const [selected, setSelected] = useState(branches[0]?.id ?? "");
  const [rotation, setRotation] = useState(true);
  const [reset, setReset] = useState(0);
  const active = branches.find((b) => b.id === selected);
  const impulsion = useRef(0);
  const [faites, setFaites] = useState(() => branches.filter((b) => b.validee).map((b) => b.id));
  const origine = useRef<HTMLSpanElement>(null);
  function celebrer(depuis: HTMLElement, couleur: string, complet: boolean) {
    lancerComete(depuis, origine.current, couleur, () => { impulsion.current = complet ? 2.2 : 1; });
  }
  const color = disciplineColor(active?.couleur ?? "");
  useEffect(() => { if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setRotation(false); }, []);
  return <section className="world-lobby" data-motion={rotation ? "on" : "off"} style={{ "--world-accent": color } as React.CSSProperties}>
    <div className="world-atmosphere" aria-hidden="true" />
    <div className="world-scene">
      <span className="crystal-origin" ref={origine} data-crystal-origin aria-hidden="true"/>
      <div className="world-fallback" aria-hidden="true"><i/></div>
      <Foyer branches={branches} faites={faites} choisie={selected} rotation={rotation} reset={reset} impulsion={impulsion} onChoisir={setSelected} />
      <div className="world-scene-tools">
        <button type="button" onClick={() => setRotation(!rotation)} aria-label={rotation ? "Mettre les animations en pause" : "Reprendre les animations"}>{rotation ? <Pause size={16}/> : <Play size={16}/>}</button>
        <button type="button" onClick={() => setReset((v) => v+1)} aria-label="Recentrer l’axe"><RotateCcw size={16}/></button>
      </div>
    </div>
    <header className="world-header">
      <Link href="/lobby" className="world-brand"><span><Compass size={23}/></span><b>Productivity<small>PERSONAL OS</small></b></Link>
      <nav className="world-nav" aria-label="Navigation du lobby">{liens.slice(0,4).map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        <details><summary>Plus</summary><div>{liens.slice(4).map(([href,label]) => <Link key={href} href={href}>{label}</Link>)}</div></details>
      </nav>
      <Link href="/realisations" className="world-rank"><span><Sparkles size={18}/></span><b>Niv. {niveau}<small>{titre}</small></b></Link>
    </header>
    <div className="world-content">
      <p className="world-kicker"><i/> AUJOURD’HUI</p>
      <h1>Ton axe.<br/>{" "}<em>Ta lumière.</em></h1>
      <p className="world-intro">Chaque discipline validée chauffe le cristal.</p>
      <div className="world-quest">
        <span className="world-quest-label"><Layers3 size={15}/> QUÊTE PRINCIPALE</span>
        <strong>{objectif ?? "Choisir un premier objectif"}</strong>
        {chemin.length > 1 && <div className="world-path" aria-label="Parcours de l’objectif">{chemin.slice(1).map((nom, i) => <span key={i}>↳ {nom}</span>)}</div>}
        {progression !== null && <div className="world-progress"><i><b style={{width: progression + "%"}}/></i><small>{progression}%</small></div>}
        {etape && <p>Prochaine étape · {etape.texte} <b>+{etape.xp} XP</b></p>}
        <Link href={etape ? "/jour?date=" + etape.date : "/objectifs"}>{etape ? "Ouvrir la mission" : "Explorer les objectifs"} <ArrowRight size={17}/></Link>
      </div>
      <Link className="world-level" href="/realisations"><span>PROGRESSION · NIVEAU {niveau}</span><b>{xp} / 300 XP</b><i><u style={{width: xp/3 + "%"}}/></i><small>Vers {prochainTitre}</small></Link>
    </div>
    <div className="world-zones">
      <RituelDuJour branches={branches} choisie={selected} anime={rotation} onChoisir={setSelected} onValider={celebrer} onFaites={setFaites} />
    </div>
    <a className="world-scroll" href="#lobby-objectif">Suivre l’axe ↓</a>
  </section>;
}
