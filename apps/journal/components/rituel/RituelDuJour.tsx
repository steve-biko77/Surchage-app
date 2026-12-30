"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { disciplineColor } from "../DisciplineGlyph";
import type { BrancheCompetence } from "../LobbySkillTree";
import { NoteDuJour } from "./NoteDuJour";
import { NouvelleDiscipline } from "./NouvelleDiscipline";
import { Orbe } from "./Orbe";
import { useRituel } from "./useRituel";

const jours = (n: number) => (n === 0 ? "à lancer" : `${n} j`);

/** Le rituel du lobby : un toucher par discipline, tout le reste est facultatif. */
export function RituelDuJour({ branches, choisie, onChoisir, onValider }: {
  branches: BrancheCompetence[]; choisie: string; onChoisir: (id: string) => void;
  onValider: (depuis: HTMLElement, couleur: string, complet: boolean) => void;
}) {
  const suivis = branches.map((b) => ({ id: b.id, fait: b.validee, serie: b.serie }));
  const { etat, definir, noter } = useRituel(suivis);
  const [ajout, setAjout] = useState(false);

  const etats = suivis.map(etat);
  const faites = etats.filter((e) => e.fait).length;
  const complet = branches.length > 0 && faites === branches.length;
  const index = branches.findIndex((b) => b.id === choisie);
  const active = branches[index];
  const etatActif = etats[index];
  const mission = active?.parcours.flatMap((p) => p.missions).find((m) => !m.fait && !m.bloquants.length);

  function toucher(i: number, el: HTMLElement) {
    const b = branches[i];
    onChoisir(b.id);
    setAjout(false);
    if (definir(suivis[i], true)) onValider(el, disciplineColor(b.couleur), faites + 1 === branches.length);
  }

  return (
    <section className="rituel" data-complet={complet} aria-label="Rituel du jour">
      <header className="rituel-tete">
        <h2>{complet ? "Journée complète" : "Rituel du jour"}</h2>
        <span aria-live="polite">{branches.length ? `${faites} sur ${branches.length}` : "Allume ta première discipline"}</span>
      </header>
      <ul className="rituel-orbes" data-large={branches.length > 6}>
        {branches.map((b, i) => (
          <li key={b.id} data-lie={i > 0 && etats[i].fait && etats[i - 1].fait}
            style={{ "--c": disciplineColor(b.couleur), "--p": disciplineColor(branches[i - 1]?.couleur ?? b.couleur) } as React.CSSProperties}>
            <Orbe nom={b.nom} couleur={b.couleur} fait={etats[i].fait} eclat={etats[i].eclat} choisi={b.id === choisie}
              etiquette={etats[i].fait ? `${b.nom}, validée aujourd’hui. Voir le détail` : `Valider ${b.nom} pour aujourd’hui`}
              onClick={(el) => toucher(i, el)} />
            <strong>{b.nom}</strong>
            <small key={etats[i].serie} data-monte={etats[i].eclat > 0 && etats[i].fait}>{jours(etats[i].serie)}</small>
          </li>
        ))}
        <li>
          <button type="button" className="orbe-plus" aria-expanded={ajout} aria-label="Ajouter une discipline" onClick={() => setAjout(!ajout)}><Plus size={20} /></button>
          <strong>Ajouter</strong>
        </li>
      </ul>
      {ajout ? (
        <NouvelleDiscipline couleursPrises={branches.map((b) => b.couleur)} onCree={onChoisir} onFermer={() => setAjout(false)} />
      ) : active && etatActif && (
        <div className="rituel-detail">
          {etatActif.fait
            ? <NoteDuJour key={active.id} note={active.note} onNoter={(n) => void noter(active.id, n)} onAnnuler={() => definir(suivis[index], false)} />
            : <span>Touche un orbe pour valider ta séance.</span>}
          <Link href={mission ? `/jour?date=${mission.date}` : "#lobby-competences"}>{mission ? mission.texte : `Parcours ${active.nom}`} <ArrowRight size={15} /></Link>
        </div>
      )}
    </section>
  );
}
