"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { paroleAcolyte } from "@/lib/domain/acolyte";
import { disciplineColor } from "../DisciplineGlyph";
import type { BrancheCompetence } from "../LobbySkillTree";
import { Acolyte, type HumeurAcolyte } from "./Acolyte";
import { NoteDuJour } from "./NoteDuJour";
import { NouvelleDiscipline } from "./NouvelleDiscipline";
import { Orbe } from "./Orbe";
import { useRituel } from "./useRituel";

const jours = (n: number) => (n === 0 ? "à lancer" : `${n} j`);

/** Le rituel du lobby : un toucher par discipline, tout le reste est facultatif. */
export function RituelDuJour({ branches, choisie, anime, onChoisir, onValider, onFaites }: {
  branches: BrancheCompetence[]; choisie: string; anime: boolean; onChoisir: (id: string) => void;
  onFaites: (ids: string[]) => void;
  onValider: (depuis: HTMLElement, couleur: string, complet: boolean) => void;
}) {
  const suivis = branches.map((b) => ({ id: b.id, fait: b.validee, serie: b.serie }));
  const { etat, definir, noter, panne } = useRituel(suivis);
  const [ajout, setAjout] = useState(false);
  const [derniere, setDerniere] = useState<string | null>(null);
  // L'heure n'est connue que du navigateur : la lire au rendu casserait l'hydratation.
  const [heure, setHeure] = useState<number | null>(null);
  useEffect(() => {
    const lire = () => setHeure(new Date().getHours());
    lire();
    const minuteur = setInterval(lire, 60_000);
    return () => clearInterval(minuteur);
  }, []);

  const etats = suivis.map(etat);
  const faites = etats.filter((e) => e.fait).length;
  const allumees = suivis.filter((_, i) => etats[i].fait).map((s) => s.id).join();
  useEffect(() => { onFaites(allumees ? allumees.split(",") : []); }, [allumees, onFaites]);
  const complet = branches.length > 0 && faites === branches.length;
  const index = branches.findIndex((b) => b.id === choisie);
  const active = branches[index];
  const etatActif = etats[index];
  const mission = active?.parcours.flatMap((p) => p.missions).find((m) => !m.fait && !m.bloquants.length);

  // La goutte s'étire dans le sens où elle coule.
  const place = ajout ? branches.length : index;
  const [trajet, setTrajet] = useState({ place, sens: "droite" });
  if (trajet.place !== place) setTrajet({ place, sens: place > trajet.place ? "droite" : "gauche" });
  const sens = trajet.sens;
  const liste = useRef<HTMLUListElement>(null);
  const goutte = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const ul = liste.current;
    if (!ul) return;
    const poser = () => {
      const li = ul.children[place] as HTMLElement | undefined;
      if (!li) return;
      goutte.current?.style.setProperty("--x", `${li.offsetLeft + li.offsetWidth / 2}px`);
      goutte.current?.style.setProperty("--y", `${li.offsetTop + 27}px`);
    };
    poser();
    const taille = new ResizeObserver(poser);
    taille.observe(ul);
    return () => taille.disconnect();
  }, [place, branches.length]);

  const humeur: HumeurAcolyte = panne ? "panne" : ajout ? "ecoute" : complet ? "complet" : heure !== null && (heure >= 22 || heure < 6) ? "nuit" : "attente";
  const parole = paroleAcolyte({ suivis: branches.map((b, i) => ({ nom: b.nom, ...etats[i] })), heure, derniere, panne, ajout });

  function toucher(i: number, el: HTMLElement) {
    const b = branches[i];
    onChoisir(b.id);
    setAjout(false);
    if (!definir(suivis[i], true)) return;
    setDerniere(b.nom);
    onValider(el, disciplineColor(b.couleur), faites + 1 === branches.length);
  }

  return (
    <section className="rituel" data-complet={complet} aria-label="Rituel du jour">
      <header className="rituel-tete">
        <Acolyte taille={112} humeur={humeur} anime={anime} eclat={etats.reduce((n, e) => n + e.eclat, 0)}
          couleurs={branches.map((b, i) => (etats[i].fait ? disciplineColor(b.couleur) : null))} />
        <div>
          <h2>{complet ? "Journée complète" : "Rituel du jour"}</h2>
          <p aria-live="polite"><span key={parole}>{parole}</span></p>
        </div>
        {branches.length > 0 && <b className="rituel-compte" aria-label={`${faites} disciplines validées sur ${branches.length}`}>{faites}<small>/{branches.length}</small></b>}
      </header>
      <ul ref={liste} className="rituel-orbes" data-large={branches.length > 6}>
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
        {(index >= 0 || ajout) && <li ref={goutte} className="goutte" aria-hidden="true" data-sens={sens}
          style={{ "--c": ajout ? "#8fdcff" : disciplineColor(active.couleur) } as React.CSSProperties} />}
      </ul>
      {ajout ? (
        <NouvelleDiscipline couleursPrises={branches.map((b) => b.couleur)} onCree={onChoisir} onFermer={() => setAjout(false)} />
      ) : active && etatActif && (
        <div className="rituel-detail">
          {etatActif.fait
            ? <NoteDuJour key={active.id} note={active.note} onNoter={(n) => void noter(active.id, n)} onAnnuler={() => definir(suivis[index], false)} />
            : <span>Un toucher sur l’orbe suffit.</span>}
          <Link href={mission ? `/jour?date=${mission.date}` : "#lobby-competences"}>{mission ? mission.texte : `Parcours ${active.nom}`} <ArrowRight size={15} /></Link>
        </div>
      )}
    </section>
  );
}
