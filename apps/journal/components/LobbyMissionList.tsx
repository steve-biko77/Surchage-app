"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { showToast } from "@/lib/toast";
import { IconCheck, IconClock, IconTarget } from "@/components/icons";

type Mission = {
  id: string;
  texte: string;
  date: string;
  heure: string | null;
  fait: boolean;
  ignoree: boolean;
  objectif: string | null;
  discipline: string | null;
  bloquants: string[];
};

export default function LobbyMissionList({ taches, aujourdHui }: { taches: Mission[]; aujourdHui: string }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState<string | null>(null);
  const [recompense, setRecompense] = useState<{ mission: Mission; xp: number; titre: string } | null>(null);

  function gainXP(mission: Mission) {
    return 25 + (mission.objectif ? 15 : 0) + (mission.discipline ? 10 : 0) + (mission.heure ? 5 : 0);
  }

  function titreRecompense(mission: Mission) {
    const action = `${mission.texte} ${mission.objectif ?? ""} ${mission.discipline ?? ""}`.toLocaleLowerCase("fr-FR");
    const groupes: Array<{ mots: string[]; titres: string[] }> = [
      { mots: ["sport", "courir", "marche", "muscu", "vélo", "yoga", "bouger", "entraînement"], titres: ["Le corps a pris de l'avance", "Endurance débloquée", "La forme répond présent"] },
      { mots: ["budget", "épargne", "invest", "finance", "argent", "facture"], titres: ["Ton futur financier te remercie", "Le gardien du portefeuille", "Une décision qui compte"] },
      { mots: ["lire", "lecture", "étudier", "apprendre", "cours", "réviser", "formation"], titres: ["Une idée de plus dans ton arsenal", "Savoir acquis : +1", "Le cerveau vient de level up"] },
      { mots: ["projet", "travail", "code", "créer", "écrire", "construire", "ranger"], titres: ["Une brique posée pour le grand plan", "Le chantier avance", "Création en mouvement"] },
    ];
    const groupe = groupes.find((candidat) => candidat.mots.some((mot) => action.includes(mot)));
    const variantes = groupe?.titres ?? ["Un pas réel vers ta liberté", "Tu as tenu ton cap", "Action accomplie, élan gagné"];
    const index = [...mission.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % variantes.length;
    return variantes[index];
  }

  async function basculer(mission: Mission) {
    if (enCours) return;
    setEnCours(mission.id);
    try {
      const response = await fetch(`/api/taches/${mission.id}`, { method: "PATCH" });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "La mission n'a pas pu être mise à jour.");
      }
      const { avance } = await response.json();
      if (avance) showToast(avance);
      if (!mission.fait) {
        setRecompense({ mission, xp: gainXP(mission), titre: titreRecompense(mission) });
      } else {
        showToast("Mission replacée dans la liste");
      }
      router.refresh();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Impossible de mettre à jour cette mission");
    } finally {
      setEnCours(null);
    }
  }

  if (taches.length === 0) {
    return <div className="lobby-empty-missions"><span aria-hidden="true">✦</span><p>Aucune mission posée. Ton espace est calme — ajoute une tâche quand tu le décides.</p><a href="/jour">Préparer ma journée <span aria-hidden="true">→</span></a></div>;
  }

  return (
    <div className="lobby-missions-wrap">
      <ul className="lobby-mission-list">
        {taches.map((mission) => {
        const reportee = mission.date < aujourdHui && !mission.fait;
        return (
          <li key={mission.id} className={`lobby-mission ${mission.fait ? "completed" : ""} ${enCours === mission.id ? "busy" : ""}`}>
            <button
              className="lobby-mission-check"
              type="button"
              aria-label={mission.fait ? `Remettre « ${mission.texte} » dans les missions` : `Terminer « ${mission.texte} »`}
              aria-pressed={mission.fait}
              disabled={enCours !== null || (!mission.fait && mission.bloquants.length > 0)}
              title={mission.bloquants.length ? `Attend ${mission.bloquants.join(", ")}` : undefined}
              onClick={() => basculer(mission)}
            ><IconCheck /></button>
            <span className="lobby-mission-copy"><strong>{mission.texte}</strong><span className="lobby-mission-meta">
              {mission.heure && <span><IconClock /> {mission.heure}</span>}
              {mission.objectif && <span><IconTarget /> {mission.objectif}</span>}
              {mission.discipline && <span>{mission.discipline}</span>}
              {reportee && <span className="lobby-overdue-tag">À reprendre</span>}
              {!mission.fait && mission.bloquants.length > 0 && <span>Attend {mission.bloquants.join(", ")}</span>}
            </span></span>
            {!mission.fait && <span className="lobby-mission-xp" aria-label={`${gainXP(mission)} points d'expérience`}>✦ <strong>+{gainXP(mission)}</strong><small>XP</small></span>}
            <span className="lobby-mission-state">{mission.fait ? "Accomplie" : "En attente"}</span>
          </li>
        );
        })}
      </ul>
      {recompense && (
        <div className="lobby-reward-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setRecompense(null); }}>
          <section className="lobby-reward-dialog" role="dialog" aria-modal="true" aria-labelledby="lobby-reward-title">
            <button type="button" className="lobby-reward-close" aria-label="Fermer la récompense" onClick={() => setRecompense(null)}>×</button>
            <div className="lobby-reward-burst" aria-hidden="true"><span>✦</span><i>✦</i><b>✧</b><em>✦</em></div>
            <p className="lobby-reward-kicker">QUÊTE ACCOMPLIE</p>
            <h2 id="lobby-reward-title">{recompense.titre}</h2>
            <p className="lobby-reward-action">{recompense.mission.texte}</p>
            <div className="lobby-reward-xp"><span>✦</span><strong>+{recompense.xp}</strong><small>XP</small></div>
            <div className="lobby-reward-details">
              <span><b>+25 XP</b> action accomplie</span>
              {recompense.mission.objectif && <span><b>+15 XP</b> liée à la quête « {recompense.mission.objectif} »</span>}
              {recompense.mission.discipline && <span><b>+10 XP</b> discipline · {recompense.mission.discipline}</span>}
              {recompense.mission.heure && <span><b>+5 XP</b> mission planifiée</span>}
            </div>
            <p className="lobby-reward-note">Les XP reflètent les missions terminées. Tu gardes le contrôle du rythme.</p>
            <button type="button" className="lobby-reward-continue" onClick={() => setRecompense(null)}>Continuer l'aventure <span aria-hidden="true">→</span></button>
          </section>
        </div>
      )}
    </div>
  );
}
