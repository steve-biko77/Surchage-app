"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, LockKeyhole, Sparkles } from "lucide-react";
import LobbyAxe from "./LobbyAxe";

export type BrancheCompetence = {
  id: string;
  nom: string;
  icone: string;
  couleur: string;
  joursValides: number;
  activeAujourdhui: boolean;
  missionsTerminees: number;
  missionsTotal: number;
  parcours: Array<{
    id: string;
    nom: string;
    missions: Array<{ id: string; texte: string; date: string; fait: boolean }>;
  }>;
};

function rangPour(niveau: number): string {
  if (niveau >= 8) return "Légende";
  if (niveau >= 5) return "Éveillé";
  if (niveau >= 3) return "En évolution";
  return "À découvrir";
}

function libelleDate(date: string): string {
  const d = new Date(`${date}T12:00:00`);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export default function LobbySkillTree({ branches }: { branches: BrancheCompetence[] }) {
  const [selection, setSelection] = useState(branches[0]?.id ?? "");
  const active = branches.find((branche) => branche.id === selection) ?? branches[0];
  const croissance = Math.min(100, Math.round(branches.reduce((sum, b) => sum + b.joursValides + b.missionsTerminees * 0.6, 0) * 2));

  if (branches.length === 0) {
    return (
      <section className="lobby-panel lobby-skill-panel" aria-labelledby="lobby-skill-title">
        <div className="lobby-panel-heading"><div><span className="lobby-overline">ARBRE DE COMPÉTENCES</span><h2 id="lobby-skill-title">La forêt attend son premier pas</h2></div><span className="lobby-tree-signal"><i /> À éveiller</span></div>
        <p className="lobby-empty-copy">Choisis une discipline pour voir apparaître ses quêtes et faire grandir ton arbre.</p>
        <Link className="lobby-skill-link" href="/disciplines">Choisir une discipline →</Link>
      </section>
    );
  }

  return (
    <section className="lobby-panel lobby-skill-panel" aria-labelledby="lobby-skill-title">
      <div className="lobby-panel-heading">
        <div><span className="lobby-overline">CARTE DES COMPÉTENCES · {branches.length} BRANCHES</span><h2 id="lobby-skill-title">Fais grandir ton terrain de jeu</h2></div>
        <span className="lobby-tree-signal"><i /> {branches.reduce((n, b) => n + b.parcours.length, 0)} parcours</span>
      </div>
      <div className="lobby-skill-layout">
        <div className="lobby-skill-scene" role="group" aria-label="Carte des disciplines. Sélectionne une branche pour voir ses quêtes.">
          <LobbyAxe branches={branches.map((b) => ({ id: b.id, couleur: b.couleur }))} selectedId={selection} />
          <span className="lobby-tree-level"><Sparkles size={12} /> NIVEAU {Math.max(1, Math.floor(croissance / 15) + 1)}</span>
          <div className="lobby-axe-hint" aria-hidden="true">Glisse pour tourner l'axe · sélectionne une discipline</div>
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
            <span className="lobby-overline">TA BRANCHE · {active.missionsTerminees}/{active.missionsTotal} PAS VALIDÉS</span>
            <h3>{active.nom}</h3>
            <p>{rangPour(Math.floor(active.joursValides / 5) + 1)} · {active.joursValides} jours de pratique validés</p>
            <div className="lobby-skill-detail-track"><i style={{ width: `${(active.joursValides % 5) * 20}%`, "--skill-color": active.couleur } as React.CSSProperties} /></div>
            <small>{5 - (active.joursValides % 5)} validations avant le prochain palier</small>
            <div className="lobby-skill-quest-link"><span>QUÊTES SUR CETTE BRANCHE</span><strong>{active.parcours.reduce((n, p) => n + p.missions.length, 0)}</strong></div>
            <div className="lobby-skill-quests">
              {active.parcours.length === 0 ? (
                <div className="lobby-skill-quest-empty"><span>🌱</span><p>Le sentier est vierge. Ajoute une tâche ou relie un objectif à cette discipline pour faire apparaître ses quêtes.</p></div>
              ) : active.parcours.slice(0, 3).map((parcours) => {
                const missions = parcours.missions.slice(-5);
                const prochainIndex = missions.findIndex((mission) => !mission.fait);
                return (
                  <section className="lobby-skill-route" key={parcours.id}>
                    <div className="lobby-skill-route-heading"><strong>{parcours.nom}</strong><small>{parcours.missions.filter((m) => m.fait).length}/{parcours.missions.length}</small></div>
                    <ol>
                      {missions.map((mission, index) => {
                        const terminee = mission.fait;
                        const verrouillee = !terminee && prochainIndex !== -1 && index > prochainIndex;
                        return (
                          <li key={mission.id} className={`${terminee ? "done" : ""} ${verrouillee ? "locked" : "current"}`}>
                            <span className="lobby-skill-quest-state" aria-hidden="true">{terminee ? <Check size={12} /> : verrouillee ? <LockKeyhole size={10} /> : <Sparkles size={11} />}</span>
                            <span className="lobby-skill-quest-copy"><strong>{mission.texte}</strong><small>{terminee ? "Accomplie · " : verrouillee ? "Se débloque après l'étape précédente · " : "Prochaine étape · "}{libelleDate(mission.date)}</small></span>
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                );
              })}
              {active.parcours.length > 3 && <Link className="lobby-skill-link" href="/objectifs">Voir les {active.parcours.length - 3} autres parcours →</Link>}
            </div>
            <Link className="lobby-skill-open" href="/jour">Ouvrir mes quêtes <span aria-hidden="true">↗</span></Link>
          </aside>
        )}
      </div>
      <p className="lobby-skill-footnote">Arbre 3D original qui grandit avec ton activité. Quêtes reliées à tes tâches et objectifs; les étapes terminées restent visibles dans ton historique.</p>
    </section>
  );
}
