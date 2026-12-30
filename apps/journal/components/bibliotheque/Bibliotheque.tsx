"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Search, X } from "lucide-react";
import { correspond, ranger, resume, type Livre, type Rangement } from "@/lib/domain/bibliotheque";
import { creerEtagere, type EtatLecture, type Etagere } from "./scene";

const RANGEMENTS: [Rangement, string][] = [["temps", "Temps"], ["couleur", "Couleur"], ["epaisseur", "Épaisseur"]];
const REPOS: EtatLecture = { mode: "etagere", page: 0, pages: 0, gauche: "", droite: "" };

export default function Bibliotheque({ livres, onIdees }: { livres: Livre[]; onIdees?: () => void }) {
  const hote = useRef<HTMLDivElement>(null), scene = useRef<Etagere | null>(null), derniers = useRef(livres), ouvrirBtn = useRef<HTMLButtonElement>(null), retour = useRef<HTMLElement | null>(null);
  const [par, setPar] = useState<Rangement>("temps");
  const [recherche, setRecherche] = useState("");
  const [survol, setSurvol] = useState<string | null>(null);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [lecture, setLecture] = useState<EtatLecture>(REPOS);
  const [rapport, setRapport] = useState(0.5);
  const [sans3d, setSans3d] = useState(false);

  const ordre = useMemo(() => ranger(livres, par).map((l) => l.id), [livres, par]);
  const trouves = useMemo(() => (recherche.trim() ? livres.filter((l) => correspond(l, recherche)) : null), [livres, recherche]);
  const livre = livres.find((l) => l.id === choisi), montre = livres.find((l) => l.id === survol);
  const etat = useRef({ ordre }); useEffect(() => { etat.current = { ordre }; derniers.current = livres; });

  useEffect(() => {
    const el = hote.current; if (!el) return;
    let vivant = true;
    const police = `${getComputedStyle(document.documentElement).getPropertyValue("--font-livre").trim() || "Georgia"}, Georgia, serif`;
    // La police doit être là avant d'imprimer les couvertures, sinon elles restent en Georgia.
    Promise.all(["400 35px ", "500 60px ", "600 60px ", "italic 400 30px "].map((s) => document.fonts.load(s + police).catch(() => []))).then(() => {
      if (!vivant) return;
      scene.current = creerEtagere(el, derniers.current, etat.current.ordre, police, { survol: setSurvol, choix: setChoisi, lecture: setLecture, hauteur: setRapport });
      if (!scene.current) setSans3d(true);
    });
    return () => { vivant = false; scene.current?.detruire(); scene.current = null; };
  }, []);
  useEffect(() => { scene.current?.relier(livres); scene.current?.ranger(ordre); }, [livres, ordre]);
  useEffect(() => { scene.current?.eclairer(trouves ? new Set(trouves.map((l) => l.id)) : null); }, [trouves]);

  const pris = lecture.mode !== "etagere";
  useEffect(() => {
    if (!pris) { retour.current?.focus({ preventScroll: true }); retour.current = null; return; }
    retour.current = document.activeElement as HTMLElement; ouvrirBtn.current?.focus({ preventScroll: true });
    const html = document.documentElement, avant = html.style.overflow; html.style.overflow = "hidden";
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") scene.current?.reposer();
      else if (e.key === "ArrowRight") scene.current?.tourner(1);
      else if (e.key === "ArrowLeft") scene.current?.tourner(-1);
    };
    window.addEventListener("keydown", touche);
    return () => { html.style.overflow = avant; window.removeEventListener("keydown", touche); };
  }, [pris]);

  if (sans3d) return <p className="biblio-secours">Ton navigateur n’affiche pas la 3D. Toutes tes notes sont dans l’onglet Chronique.</p>;
  const vides = !livres.some((l) => l.blocs.length);
  return (
    <section className="biblio" data-mode={lecture.mode} aria-label="Bibliothèque de tes notes">
      <div className="biblio-barre">
        <div className="biblio-rangement" role="group" aria-label="Ranger les livres">
          <span>Ranger par</span>
          {RANGEMENTS.map(([v, nom]) => <button key={v} type="button" aria-pressed={par === v} onClick={() => setPar(v)}>{nom}</button>)}
        </div>
        <label className="biblio-cherche"><Search size={16} aria-hidden="true" />
          <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Un mot, une date…" aria-label="Rechercher dans tous les livres" />
          {trouves && <span aria-live="polite">{trouves.length ? `${trouves.length} livre${trouves.length > 1 ? "s" : ""}` : "Aucun livre"}</span>}
        </label>
      </div>
      <div className="biblio-cadre" style={{ "--rapport": rapport } as React.CSSProperties}>
        <div ref={hote} className="biblio-scene" />
        {pris && livre && lecture.mode === "main" && (
          <div className="biblio-fiche">
            <p>{livre.genre === "mois" ? "Volume du mois" : livre.genre === "idees" ? "Tes étincelles" : "Carnet de discipline"}</p>
            <h2>{livre.titre} <small>{livre.sousTitre}</small></h2>
            <blockquote>{livre.blocs.length ? livre.blocs[livre.blocs.length - 1].texte.slice(0, 150) + (livre.blocs[livre.blocs.length - 1].texte.length > 150 ? "…" : "") : "Rien d’écrit ici pour l’instant."}</blockquote>
            <span>{resume(livre)}{lecture.pages > 1 && livre.blocs.length ? `, ${lecture.pages} pages` : ""}</span>
            <div>
              <button ref={ouvrirBtn} type="button" className="biblio-ouvrir" onClick={() => scene.current?.ouvrir()}>Ouvrir</button>
              {livre.genre === "idees" && onIdees && <button type="button" onClick={() => { scene.current?.reposer(); onIdees(); }}>Écrire une idée</button>}
              <button type="button" onClick={() => scene.current?.reposer()}>Reposer</button>
            </div>
          </div>
        )}
        {lecture.mode === "lecture" && (
          <>
            <button type="button" className="biblio-fermer" aria-label="Fermer le livre" onClick={() => scene.current?.reposer()}><X size={20} /></button>
            <div className="biblio-pages">
              <button type="button" aria-label="Page précédente" disabled={lecture.page === 0} onClick={() => scene.current?.tourner(-1)}><ArrowLeft size={18} /></button>
              <span>{lecture.page + 1} / {lecture.pages}</span>
              <button type="button" aria-label="Page suivante" disabled={lecture.page >= lecture.pages - 1} onClick={() => scene.current?.tourner(1)}><ArrowRight size={18} /></button>
            </div>
            <div className="lecteur-seul" aria-live="polite">{lecture.gauche} {lecture.droite}</div>
          </>
        )}
      </div>
      {!pris && (
        <p className="biblio-legende" aria-hidden="true">{montre ? <><b>{montre.titre}</b> {montre.sousTitre}, {resume(montre).toLowerCase()}</> : vides ? "Tes livres sont vierges : ils s’épaississent à chaque note." : "Prends un livre. Touche la lampe pour éteindre."}</p>
      )}
      {!pris && <ul className="lecteur-seul">{ordre.map((id) => { const l = livres.find((x) => x.id === id)!; return <li key={id}><button type="button" onFocus={() => scene.current?.survoler(id)} onBlur={() => scene.current?.survoler(null)} onClick={() => scene.current?.prendre(id)}>{l.titre} {l.sousTitre}, {resume(l)}</button></li>; })}</ul>}
    </section>
  );
}
