"use client";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { DisciplineGlyph, disciplineColor } from "../DisciplineGlyph";

const ETINCELLES = Array.from({ length: 12 }, (_, i) => i);

/**
 * L'orbe d'une discipline. Éteint, il attend ; au toucher, l'anneau se charge
 * puis libère son éclat ; ensuite il reste allumé pour la journée.
 * `eclat` est un compteur : chaque incrément rejoue l'animation.
 */
export function Orbe({ nom, couleur, fait, eclat, taille = 54, onClick, etiquette, choisi }: {
  nom: string; couleur: string; fait: boolean; eclat: number; taille?: number;
  onClick: (el: HTMLElement) => void; etiquette: string; choisi?: boolean;
}) {
  const [joue, setJoue] = useState(0);
  useEffect(() => {
    if (!eclat) return;
    setJoue(eclat);
    const fin = setTimeout(() => setJoue(0), 1400);
    return () => clearTimeout(fin);
  }, [eclat]);

  return (
    <button
      type="button"
      className="orbe"
      data-fait={fait}
      data-joue={joue > 0}
      data-choisi={choisi || undefined}
      aria-label={etiquette}
      style={{ "--c": disciplineColor(couleur), "--t": `${taille}px` } as React.CSSProperties}
      onClick={(e) => onClick(e.currentTarget)}
    >
      <svg className="orbe-anneau" viewBox="0 0 60 60" aria-hidden="true">
        <circle cx="30" cy="30" r="27" />
        <circle className="charge" cx="30" cy="30" r="27" pathLength={100} />
      </svg>
      <span className="orbe-coeur" aria-hidden="true">
        <DisciplineGlyph name={nom} size={Math.round(taille * 0.38)} />
      </span>
      {fait && <span className="orbe-coche" aria-hidden="true"><Check size={11} strokeWidth={3.4} /></span>}
      {joue > 0 && (
        <span className="orbe-eclat" key={joue} aria-hidden="true">
          <b />
          {ETINCELLES.map((i) => <i key={i} style={{ "--a": `${i * 30 + (i % 2) * 9}deg`, "--d": `${0.8 + (i % 3) * 0.25}` } as React.CSSProperties} />)}
        </span>
      )}
    </button>
  );
}
