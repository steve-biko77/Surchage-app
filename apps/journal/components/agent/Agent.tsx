"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUp, Check, X } from "lucide-react";
import { Acolyte } from "../rituel/Acolyte";
import type { Contexte, Genre, Proposition } from "@/lib/agent/comprendre";
import type { Geste } from "@/lib/adapters/agent";
import { surOuverture } from "./ouvrir";

type Tour = { id: number; moi: string; lui: string; lot: Proposition[]; etat: "attente" | "remplace" | "fait" | "defait"; gestes?: Geste[]; bilan?: string };
type Cerveau = typeof import("@/lib/agent/comprendre");
const EXEMPLES = ["Je veux apprendre le piano", "Sport tous les lundis et jeudis à 18h", "Aujourd’hui j’ai couru et j’ai appelé la banque"];
const GENRES: [Genre, string][] = [["tache", "Tâche"], ["routine", "Routine"], ["idee", "Idée"], ["cocher", "Déjà fait"], ["rien", "Rien"]];
const VERBE: Partial<Record<Proposition["action"], string>> = { cocher: "Cocher", valider: "Discipline", deplacer: "Déplacer", supprimer: "Supprimer", objectif: "Objectif" };
const genreDe = (p: Proposition): Genre => (p.action === "routine" ? "routine" : p.action === "idee" ? "idee" : p.faite ? "cocher" : "tache");

function bilanDe(gestes: Geste[]): string {
  const n = (...f: Geste["fait"][]) => gestes.filter((g) => f.includes(g.fait)).length, dit: string[] = [], ajoute = n("tache", "routine", "objectif", "idee"), coche = n("cocher", "valider");
  if (ajoute) dit.push(`${ajoute} ajout${ajoute > 1 ? "s" : ""}`); if (coche) dit.push(`${coche} coché${coche > 1 ? "s" : ""}`); if (n("deplacer")) dit.push("déplacé"); if (n("supprimer")) dit.push("supprimé");
  return dit.length ? `C’est fait : ${dit.join(", ")}.` : "C’était déjà fait.";
}

/** L'acolyte, présent sur toutes les pages : on lui écrit, il propose, on valide. */
export default function Agent() {
  const router = useRouter(), chemin = usePathname();
  const [ouvert, setOuvert] = useState(false), [texte, setTexte] = useState(""), [tours, setTours] = useState<Tour[]>([]), [occupe, setOccupe] = useState(false), [eclat, setEclat] = useState(0), [panne, setPanne] = useState(""), [focus, setFocus] = useState(false);
  const ctx = useRef<Contexte | null>(null), cerveau = useRef<Cerveau | null>(null), champ = useRef<HTMLTextAreaElement>(null), fil = useRef<HTMLDivElement>(null), bouton = useRef<HTMLButtonElement>(null), numero = useRef(0), pret = useRef<Promise<void> | null>(null);

  const reveiller = useCallback(() => {
    pret.current = (async () => {
      const [c, r] = await Promise.all([import("@/lib/agent/comprendre"), fetch("/api/agent")]);
      if (!r.ok) throw new Error(); cerveau.current = c; ctx.current = await r.json();
    })();
    pret.current.then(() => setPanne(""), () => setPanne("Je n’arrive pas à lire tes données. Vérifie ta connexion, puis renvoie ton message."));
    return pret.current;
  }, []);
  const ouvrir = useCallback((t?: string) => { setOuvert(true); if (t) setTexte(t); void reveiller().catch(() => {}); window.setTimeout(() => champ.current?.focus(), 60); }, [reveiller]);
  useEffect(() => surOuverture(ouvrir), [ouvrir]);
  const fermer = useCallback(() => { setOuvert(false); bouton.current?.focus(); }, []);
  useEffect(() => { if (!ouvert) return; const f = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, [ouvert, fermer]);
  useEffect(() => { fil.current?.scrollTo({ top: fil.current.scrollHeight, behavior: "smooth" }); }, [tours]);
  useEffect(() => { const c = champ.current; if (c) { c.style.height = "auto"; c.style.height = `${Math.min(180, c.scrollHeight)}px`; c.style.overflowY = c.scrollHeight > 180 ? "auto" : "hidden"; } }, [texte, ouvert]);

  async function envoyer(e?: React.FormEvent) {
    e?.preventDefault(); const t = texte.trim(); if (!t || occupe) return; setOccupe(true);
    try {
      if (!ctx.current || panne) await reveiller(); else await pret.current;
      const dernier = tours.filter((x) => x.lot.length).at(-1), c = ctx.current!;
      // Le lot encore à l'écran passe avant le dernier fil validé.
      const contexte: Contexte = dernier?.etat === "attente" && dernier.lot.length ? { ...c, fil: { propositions: dernier.lot, valide: false, crees: {} } } : c;
      const l = cerveau.current!.comprendre(t, contexte), id = ++numero.current;
      setTours((s) => [...s.map((x) => (l.remplace && x.id === dernier?.id ? { ...x, etat: "remplace" as const } : x)), { id, moi: t, lui: l.reponse, lot: l.propositions, etat: "attente" }]); setTexte("");
    } catch { setPanne("Je n’arrive pas à lire tes données. Vérifie ta connexion, puis renvoie ton message."); } finally { setOccupe(false); champ.current?.focus(); }
  }
  const changer = (tour: number, cle: string, champs: Partial<Proposition>) => setTours((s) => s.map((x) => (x.id === tour ? { ...x, lot: x.lot.map((p) => (p.cle === cle ? { ...p, ...champs } : p)) } : x)));
  const lecons = useRef(new Map<string, Genre>());
  function reclasser(tour: number, p: Proposition, g: Genre) {
    if (p.source) lecons.current.set(p.source, g);
    const auj = ctx.current!.aujourdHui;
    changer(tour, p.cle, { choisie: g !== "rien", note: g === "rien" ? "je ne le proposerai plus" : "noté, je m’en souviendrai", action: g === "routine" ? "routine" : g === "idee" ? "idee" : "tache", faite: g === "cocher", jours: g === "routine" ? p.jours ?? [1, 2, 3, 4, 5, 6, 7] : undefined, date: g === "tache" ? p.date ?? auj : g === "cocher" ? auj : undefined });
  }
  async function poster(corps: unknown) { const r = await fetch("/api/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }), j = await r.json().catch(() => ({})); if (j.contexte) ctx.current = j.contexte; if (!r.ok) throw new Error(j.erreurs?.[0] ?? j.error); return j; }
  async function valider(t: Tour) {
    if (occupe) return; setOccupe(true); setPanne("");
    try {
      const r = await poster({ texte: t.moi, propositions: t.lot.filter((p) => p.choisie && p.texte.trim()), lecons: [...lecons.current].map(([cle, genre]) => ({ cle, genre })) }); lecons.current.clear();
      setTours((s) => s.map((x) => (x.id === t.id ? { ...x, etat: "fait", gestes: r.gestes, bilan: [bilanDe(r.gestes), ...r.erreurs].join(" ") } : x))); setEclat((n) => n + 1); router.refresh();
    } catch (e) { setPanne(e instanceof Error && e.message ? e.message : "Ça n’est pas parti. Réessaie."); } finally { setOccupe(false); champ.current?.focus(); }
  }
  async function annuler(t: Tour) {
    if (occupe) return; setOccupe(true);
    try { await poster({ defaire: t.gestes }); setTours((s) => s.map((x) => (x.id === t.id ? { ...x, etat: "defait", bilan: "Annulé. Tout est revenu comme avant." } : x))); router.refresh(); }
    catch { setPanne("L’annulation n’est pas partie. Réessaie."); } finally { setOccupe(false); }
  }

  const complet = tours.at(-1)?.etat === "fait";
  return (
    <>
      <button ref={bouton} type="button" className="agent-appel" data-ouvert={ouvert} data-page={chemin.split("/")[1]} aria-expanded={ouvert} aria-controls="agent" onClick={() => (ouvert ? fermer() : ouvrir())}><Acolyte taille={46} humeur="attente" /><span>Parler à l’acolyte</span></button>
      {ouvert && (
        <section id="agent" className="agent" role="dialog" aria-label="Ton acolyte">
          <header><Acolyte taille={58} humeur={panne ? "panne" : focus || occupe ? "ecoute" : complet ? "complet" : "attente"} eclat={eclat} /><div><h2>Ton acolyte</h2><p>Il propose, tu valides.</p></div><button type="button" className="agent-fermer" aria-label="Fermer" onClick={fermer}><X size={18} /></button></header>
          <div className="agent-fil" ref={fil} aria-live="polite">
            {!tours.length && <div className="agent-accueil"><p>Dis-moi ce que tu as à faire, ce que tu veux apprendre, ou raconte ta journée.</p>{EXEMPLES.map((x) => <button key={x} type="button" onClick={() => { setTexte(x); champ.current?.focus(); }}>{x}</button>)}</div>}
            {tours.map((t) => { const n = t.lot.filter((p) => p.choisie && p.texte.trim()).length; return (
              <article key={t.id} data-etat={t.etat}>
                <p className="agent-moi">{t.moi}</p>
                <p className="agent-lui">{t.lui}</p>
                {t.lot.length > 0 && t.etat !== "remplace" && (
                  <ul className="agent-lot">
                    {t.lot.map((p) => { const fige = t.etat !== "attente", libre = !VERBE[p.action]; return (
                      <li key={p.cle} data-choisie={p.choisie}>
                        <button type="button" role="checkbox" aria-checked={p.choisie} aria-label={`${VERBE[p.action] ?? "Garder"} : ${p.texte}`} disabled={fige} onClick={() => changer(t.id, p.cle, { choisie: !p.choisie })}>{p.choisie && <Check size={14} strokeWidth={3} />}</button>
                        <div>
                          {libre || p.action === "objectif" ? <input value={p.texte} disabled={fige} aria-label="Intitulé" maxLength={300} onChange={(e) => changer(t.id, p.cle, { texte: e.target.value })} /> : <strong>{p.texte}</strong>}
                          <span className="agent-details">
                            {libre ? <select value={p.choisie || p.note !== "je ne le proposerai plus" ? genreDe(p) : "rien"} disabled={fige} aria-label="Nature" onChange={(e) => reclasser(t.id, p, e.target.value as Genre)}>{GENRES.map(([g, nom]) => <option key={g} value={g}>{nom}</option>)}</select> : <b>{VERBE[p.action]}</b>}
                            {(p.action === "tache" && !p.faite) || p.action === "deplacer" ? <><input type="date" value={p.date ?? ""} disabled={fige} aria-label="Jour" onChange={(e) => e.target.value && changer(t.id, p.cle, { date: e.target.value })} /><input type="time" value={p.heure ?? ""} disabled={fige} aria-label="Heure" onChange={(e) => changer(t.id, p.cle, { heure: e.target.value || null })} /></> : null}
                            {p.action === "routine" && cerveau.current && <em>{cerveau.current.quandDit(p, ctx.current!.aujourdHui)}</em>}
                            {p.objectifNom && <em>pour « {p.objectifNom} »</em>}
                            {p.note && <em>{p.note}</em>}
                          </span>
                        </div>
                      </li>); })}
                  </ul>
                )}
                {t.lot.length > 0 && t.etat === "attente" && <button type="button" className="agent-valider" disabled={!n || occupe} onClick={() => void valider(t)}>{occupe ? "Un instant…" : n ? `Valider${n > 1 ? ` les ${n}` : ""}` : "Rien de choisi"}</button>}
                {t.bilan && <p className="agent-bilan">{t.bilan}{t.etat === "fait" && !!t.gestes?.length && <button type="button" disabled={occupe} onClick={() => void annuler(t)}>Annuler</button>}</p>}
              </article>); })}
          </div>
          {panne && <p className="agent-panne" role="alert">{panne}</p>}
          <form onSubmit={envoyer}>
            <textarea ref={champ} rows={1} value={texte} maxLength={2000} placeholder="Écris comme ça te vient" aria-label="Ton message" onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onChange={(e) => setTexte(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void envoyer(); } }} />
            <button type="submit" aria-label="Envoyer" disabled={!texte.trim() || occupe}><ArrowUp size={18} /></button>
          </form>
        </section>
      )}
    </>
  );
}
