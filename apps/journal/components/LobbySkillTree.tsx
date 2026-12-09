"use client";

import { useState } from "react";
import Link from "next/link";

export type BrancheCompetence = {
  id: string;
  nom: string;
  icone: string;
  couleur: string;
  joursValides: number;
  activeAujourdhui: boolean;
  missionsTerminees: number;
  missionsTotal: number;
};

function rangPour(niveau: number): string {
  if (niveau >= 8) return "Légende";
  if (niveau >= 5) return "Éveillé";
  if (niveau >= 3) return "En évolution";
  return "À découvrir";
}

export default function LobbySkillTree({ branches }: { branches: BrancheCompetence[] }) {
  const [selection, setSelection] = useState(branches[0]?.id ?? "");
  const active = branches.find((branche) => branche.id === selection) ?? branches[0];
  const croissance = Math.min(100, Math.round(branches.reduce((sum, b) => sum + b.joursValides + b.missionsTerminees * 0.6, 0) * 2));

  if (branches.length === 0) {
    return (
      <section className="lobby-panel lobby-skill-panel" aria-labelledby="lobby-skill-title">
        <div className="lobby-panel-heading"><div><span className="lobby-overline">ARBRE DE COMPÉTENCES</span><h2 id="lobby-skill-title">Tes branches t'attendent</h2></div><span className="lobby-tree-signal"><i /> À éveiller</span></div>
        <p className="lobby-empty-copy">Choisis une discipline pour faire apparaître tes premières branches de progression.</p>
        <Link className="lobby-skill-link" href="/disciplines">Découvrir les disciplines →</Link>
      </section>
    );
  }

  return (
    <section className="lobby-panel lobby-skill-panel" aria-labelledby="lobby-skill-title">
      <div className="lobby-panel-heading">
        <div><span className="lobby-overline">ARBRE DE COMPÉTENCES · {branches.length} BRANCHES</span><h2 id="lobby-skill-title">Tes forces prennent forme</h2></div>
        <span className="lobby-tree-signal"><i /> Progression active</span>
      </div>
      <div className="lobby-skill-layout">
        <div className="lobby-skill-scene" role="group" aria-label="Arbre des disciplines. Sélectionne une branche pour voir ses détails.">
          <div className="lobby-tree-art" aria-hidden="true">
            <svg viewBox="0 0 640 330" preserveAspectRatio="none">
              <defs><linearGradient id="tree-trunk" x1="0" x2="1"><stop stopColor="#7c9a69"/><stop offset="1" stopColor="#397e81"/></linearGradient></defs>
              <path className="tree-trunk-shadow" d="M320 330 C300 275 345 246 319 205 C294 165 330 133 320 91 C315 63 320 35 320 7" />
              <path className="tree-trunk" style={{ strokeDasharray: 370, strokeDashoffset: 370 - croissance * 3.7 }} d="M320 330 C300 275 345 246 319 205 C294 165 330 133 320 91 C315 63 320 35 320 7" />
              <path className="tree-limb" d="M319 205 C280 186 243 160 209 121 M321 166 C362 143 390 111 426 76 M320 250 C365 235 405 213 447 180 M318 136 C278 116 257 88 239 58 M320 94 C350 78 365 52 374 30" />
              {[[209,121],[426,76],[447,180],[239,58],[374,30]].map(([cx,cy],i)=><circle key={i} className="tree-leaf" cx={cx} cy={cy} r={10+i%2*4} />)}
            </svg>
            <span className="lobby-tree-core"><b>✦</b><small>TON ARBRE</small></span>
          </div>
          <div className="lobby-skill-nodes">
            {branches.slice(0, 6).map((branche, index) => {
              const niveau = Math.floor(branche.joursValides / 5) + 1;
              const progression = (branche.joursValides % 5) * 20;
              return (
                <button
                  type="button"
                  key={branche.id}
                  className={`lobby-skill-node ${branche.activeAujourdhui ? "active" : ""} ${selection === branche.id ? "selected" : ""}`}
                  style={{ "--skill-color": branche.couleur, "--node-index": index } as React.CSSProperties}
                  aria-pressed={selection === branche.id}
                  onClick={() => setSelection(branche.id)}
                >
                  <span className="lobby-skill-node-orb"><i>{branche.icone}</i><b>Lv.{niveau}</b></span>
                  <strong>{branche.nom}</strong>
                  <span className="lobby-skill-node-track"><i style={{ width: `${progression}%` }} /></span>
                  <small>{progression}/100 vers le rang suivant</small>
                </button>
              );
            })}
          </div>
        </div>
        {active && (
          <aside className="lobby-skill-detail" aria-live="polite">
            <span className="lobby-skill-detail-icon" style={{ "--skill-color": active.couleur } as React.CSSProperties}>{active.icone}</span>
            <span className="lobby-overline">BRANCHE SÉLECTIONNÉE</span>
            <h3>{active.nom}</h3>
            <p>{rangPour(Math.floor(active.joursValides / 5) + 1)} · {active.joursValides} jours de pratique validés</p>
            <div className="lobby-skill-detail-track"><i style={{ width: `${(active.joursValides % 5) * 20}%`, "--skill-color": active.couleur } as React.CSSProperties} /></div>
            <small>{5 - (active.joursValides % 5)} validations avant le prochain palier</small>
            <div className="lobby-skill-quest-link"><span>MISSIONS LIÉES</span><strong>{active.missionsTerminees} / {active.missionsTotal}</strong></div>
            <Link href="/disciplines">Ouvrir cette discipline <span aria-hidden="true">↗</span></Link>
          </aside>
        )}
      </div>
      <p className="lobby-skill-footnote">Un palier = 5 validations de discipline. Les liens et niveaux reflètent tes données actuelles.</p>
    </section>
  );
}
