"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { IconFlame } from "./icons";
import { disciplineColor } from "./DisciplineGlyph";
import { NoteDuJour } from "./rituel/NoteDuJour";
import { NouvelleDiscipline } from "./rituel/NouvelleDiscipline";
import { Orbe } from "./rituel/Orbe";
import { useRituel } from "./rituel/useRituel";

type Jour = { date: string; fait: boolean };

type DisciplineVM = {
  id: string;
  nom: string;
  couleur: string;
  streak: number;
  faitAujourdhui: boolean;
  noteDuJour: string | null;
  historique30: Jour[];
};

function libelleJour(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

const DOWS = ["L", "M", "M", "J", "V", "S", "D"];
const DOWS_LONG = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

/** Jour de semaine le plus souvent manqué sur la période (0 = lundi). */
function jourLePlusManque(jours: Jour[]): { nom: string; manques: number } | null {
  const manques = [0, 0, 0, 0, 0, 0, 0];
  for (const j of jours) {
    if (j.fait) continue;
    const d = new Date(j.date + "T00:00:00");
    manques[(d.getDay() + 6) % 7] += 1;
  }
  let pire = 0;
  for (let i = 1; i < 7; i++) if (manques[i] > manques[pire]) pire = i;
  if (manques[pire] === 0) return null;
  return { nom: DOWS_LONG[pire], manques: manques[pire] };
}

/**
 * Calendrier des 30 derniers jours relâché au survol de la carte.
 * Trois choses le séparent d'une grille statique : les colonnes sont
 * alignées sur les jours de la semaine (on voit donc quel jour on saute),
 * la révélation remonte depuis aujourd'hui vers le passé, et une seule
 * infobulle glisse d'un jour à l'autre au lieu d'une par case.
 */
function Calendrier({ jours, couleur }: { jours: Jour[]; couleur: string }) {
  const [tip, setTip] = useState<{ x: number; y: number; fleche: number; texte: string } | null>(null);
  const [visible, setVisible] = useState(false);

  function survoler(e: React.MouseEvent<HTMLDivElement>, j: Jour) {
    const sq = e.currentTarget;
    const grille = sq.parentElement;
    if (!grille) return;
    const centre = sq.offsetLeft + sq.offsetWidth / 2;
    // L'infobulle ne doit pas dépasser de la carte : on la borne, et la
    // pointe se décale pour continuer à viser le bon jour.
    const marge = 56;
    const x = Math.min(Math.max(centre, marge), grille.offsetWidth - marge);
    setTip({
      x,
      y: sq.offsetTop + sq.offsetHeight,
      fleche: centre - x,
      texte: `${libelleJour(j.date)} · ${j.fait ? "validé" : "non validé"}`,
    });
    setVisible(true);
  }

  const total = jours.filter((j) => j.fait).length;
  const manque = jourLePlusManque(jours);

  // Décalage pour que la première case tombe dans la bonne colonne.
  const premier = new Date(jours[0].date + "T00:00:00");
  const vides = (premier.getDay() + 6) % 7;

  return (
    <div className="disc-cal">
      <div className="disc-cal-inner">
        <div className="disc-cal-pad">
          <div className="disc-cal-head">
            <span className="disc-cal-title">30 derniers jours</span>
            <span className="disc-cal-sub">{total} validés</span>
          </div>
          <div className="disc-cal-body">
            <div>
              <div className="disc-cal-dows" aria-hidden>
                {DOWS.map((d, i) => (
                  <span className="disc-cal-dow" key={i}>
                    {d}
                  </span>
                ))}
              </div>
              <div className="disc-cal-grid" onMouseLeave={() => setVisible(false)}>
                {Array.from({ length: vides }, (_, i) => (
                  <div className="disc-cal-sq vide" key={`v${i}`} style={{ animationDelay: "0ms" }} />
                ))}
                {jours.map((j, i) => (
                  <div
                    key={j.date}
                    className="disc-cal-sq"
                    style={{
                      // La cascade part d'aujourd'hui (dernière case) et remonte.
                      animationDelay: `${(jours.length - 1 - i) * 11}ms`,
                      background: j.fait ? couleur : undefined,
                      boxShadow: j.fait ? `0 2px 6px -2px ${couleur}99` : undefined,
                    }}
                    onMouseEnter={(e) => survoler(e, j)}
                  />
                ))}
                {tip && (
                  <div
                    className={`disc-tip ${visible ? "on" : ""}`}
                    style={{
                      transform: `translate(calc(${tip.x}px - 50%), calc(${tip.y}px + 7px))`,
                      ["--arrow" as string]: `calc(50% + ${tip.fleche}px)`,
                    }}
                  >
                    {tip.texte}
                  </div>
                )}
              </div>
            </div>

            {/* La lecture que l'alignement hebdomadaire rend possible. */}
            <div className="disc-read">
              <div className="disc-read-item">
                <div className="k">Régularité</div>
                <div className="v">
                  {Math.round((total / jours.length) * 100)}% <small>sur 30 jours</small>
                </div>
              </div>
              <div className="disc-read-item">
                <div className="k">Jour le plus manqué</div>
                <div className="v">
                  {manque ? (
                    <>
                      {manque.nom} <small>· {manque.manques} fois</small>
                    </>
                  ) : (
                    <>
                      aucun <small>· rien manqué</small>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DisciplinesClient({ disciplines }: { disciplines: DisciplineVM[] }) {
  const suivis = disciplines.map((d) => ({ id: d.id, fait: d.faitAujourdhui, serie: d.streak }));
  const { etat, definir, noter } = useRituel(suivis);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [ajout, setAjout] = useState(false);

  return (
    <div className="grid g-2">
      {disciplines.map((d, i) => {
        const e = etat(suivis[i]);
        const couleur = disciplineColor(d.couleur);
        // La case d'aujourd'hui s'allume avec l'orbe, sans attendre le serveur.
        const jours = d.historique30.map((j, k) => (k === d.historique30.length - 1 ? { ...j, fait: e.fait } : j));
        const quinzaine = jours.slice(-14);
        const toucher = () => {
          if (definir(suivis[i], true)) setOuverte(d.id);
          else setOuverte(ouverte === d.id ? null : d.id);
        };
        return (
          <section className="disc-card spot" key={d.id} data-fait={e.fait} style={{ "--c": couleur } as React.CSSProperties}>
            {e.eclat > 0 && e.fait && <span className="disc-onde" key={e.eclat} aria-hidden="true" />}
            <div className="disc-top">
              <div className="disc-left">
                <Orbe nom={d.nom} couleur={d.couleur} fait={e.fait} eclat={e.eclat} taille={46}
                  etiquette={e.fait ? `${d.nom}, validée aujourd’hui. Voir le détail` : `Valider ${d.nom} pour aujourd’hui`} onClick={toucher} />
                <div style={{ minWidth: 0 }}>
                  <div className="disc-name">{d.nom}</div>
                  <div className={`disc-streak ${e.eclat > 0 && e.fait ? "pop" : ""}`} key={e.serie}>
                    <IconFlame style={{ width: 13, height: 13 }} />
                    {e.serie === 0 ? "aucune série" : `${e.serie} jour${e.serie > 1 ? "s" : ""} d'affilée`}
                  </div>
                </div>
              </div>
              <button className="disc-valider" type="button" data-fait={e.fait} aria-expanded={e.fait ? ouverte === d.id : undefined} onClick={toucher}>
                {e.fait ? "Fait" : "Valider"}
              </button>
            </div>

            {e.fait && ouverte === d.id && (
              <NoteDuJour note={d.noteDuJour} onNoter={(n) => void noter(d.id, n)}
                onAnnuler={() => { definir(suivis[i], false); setOuverte(null); }} />
            )}

            <div>
              <div className="disc-heat">
                {quinzaine.map((j) => (
                  <div
                    className="disc-sq"
                    key={j.date}
                    style={j.fait ? { background: couleur, boxShadow: `0 2px 6px -2px ${couleur}99` } : undefined}
                    title={libelleJour(j.date)}
                  />
                ))}
              </div>
              <div className="disc-heat-legend">
                <span>14 derniers jours</span>
                <span>{quinzaine.filter((j) => j.fait).length} validés</span>
              </div>
            </div>

            <Calendrier jours={jours} couleur={couleur} />
          </section>
        );
      })}

      {ajout ? (
        <section className="disc-card">
          <NouvelleDiscipline couleursPrises={disciplines.map((d) => d.couleur)} onFermer={() => setAjout(false)} />
        </section>
      ) : (
        <button type="button" className="disc-nouvelle" onClick={() => setAjout(true)}>
          <span aria-hidden="true"><Plus size={20} /></span>
          {disciplines.length === 0 ? "Allume ta première discipline" : "Nouvelle discipline"}
        </button>
      )}
    </div>
  );
}
