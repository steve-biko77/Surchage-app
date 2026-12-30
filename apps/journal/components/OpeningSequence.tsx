"use client";
import { useEffect, useRef, useState } from "react";
import { CITATIONS, chutes, melanger, piocher, type MotOuverture } from "@/lib/domain/ouverture";
import { creerEau, soulever, type Goutte } from "./ouverture/eau";

const CLE = "journal_opening_played", CHUTE = 0.2, OUVRIR = 1.35;

/**
 * L'ouverture : une eau calme dans la nuit. Les anciens mots de la personne et
 * quelques citations y tombent goutte à goutte et s'ouvrent en notifications,
 * jusqu'à remplir l'écran. La dernière goutte tombe à l'endroit du cristal et
 * son onde découvre le lobby. Une fois par session, passable d'un geste ;
 * jamais sur un lien direct (une notification mène droit à sa page).
 */
export default function OpeningSequence() {
  const [joue, setJoue] = useState(false);
  const racine = useRef<HTMLDivElement>(null), toile = useRef<HTMLCanvasElement>(null), scene = useRef<HTMLDivElement>(null);

  // Le script en tête de page a déjà décidé et noirci l'écran, avant le premier rendu.
  useEffect(() => { if (document.documentElement.dataset.ouverture === "pleine") { try { sessionStorage.setItem(CLE, "1"); } catch {} setJoue(true); } }, []);

  useEffect(() => {
    const el = racine.current, hote = scene.current, html = document.documentElement;
    if (!joue || !el || !hote || !toile.current) return;
    const eau = creerEau(toile.current); if (!eau) el.classList.add("sans-eau");
    let siens: MotOuverture[] = []; const citations = melanger(CITATIONS), appel = new AbortController();
    fetch("/api/ouverture", { signal: appel.signal }).then((r) => (r.ok ? r.json() : [])).then((m) => { if (Array.isArray(m)) siens = m; }).catch(() => {});

    // Une place par notification, tirées dans le désordre et légèrement décalées.
    const w = () => window.innerWidth, h = () => window.innerHeight, large = Math.min(290, w() * 0.6), col = Math.max(2, Math.round(w() / (large * 0.98))), rang = Math.max(5, Math.round(h() / 118));
    const places = melanger(Array.from({ length: col * rang }, (_, i) => ({ c: i % col, r: Math.floor(i / col) }))).slice(0, 32);
    // Chaque goutte tombe loin des précédentes : « un peu partout », jamais deux au même endroit de suite.
    for (let i = 1; i < places.length; i++) {
      const avant = places.slice(Math.max(0, i - 4), i), loin = (p: { c: number; r: number }) => Math.min(...avant.map((a) => Math.hypot((a.c - p.c) * large, (a.r - p.r) * 118)));
      let k = i; for (let j = i + 1; j < Math.min(places.length, i + 9); j++) if (loin(places[j]) > loin(places[k])) k = j;
      [places[i], places[k]] = [places[k], places[i]];
    }
    const instants = chutes(places.length, 0.45, w() < 700 ? 3 : 3.5), derniere = instants[instants.length - 1] + 0.75;
    type Carte = { el: HTMLElement; x: number; y: number; t: number; parti: boolean };
    const cartes: Carte[] = [], gouttes: Goutte[] = [];
    let suivante = 0, impact = Infinity, image = 0, debut = performance.now(), finale: HTMLElement | null = null, fini = false, centre = { x: w() / 2, y: h() * 0.42 };
    const viser = () => { const c = document.querySelector("[data-crystal-origin]")?.getBoundingClientRect(); if (c && c.top > 0 && c.top < h()) centre = { x: c.left + c.width / 2, y: c.top + c.height / 2 }; };

    const poser = (t: number) => {
      const mot = piocher(siens, citations, suivante), p = places[suivante++]; if (!mot) return;
      const x = Math.max(large / 2 + 8, Math.min(w() - large / 2 - 8, ((p.c + 0.5 + (Math.random() - 0.5) * 0.24) / col) * w())), y = ((p.r + 0.5 + (Math.random() - 0.5) * 0.36) / rang) * h();
      const carte = document.createElement("div"); carte.className = "ouv-carte"; carte.dataset.genre = mot.genre; carte.style.cssText = `left:${x}px;top:${y}px;width:${large}px`;
      if (mot.couleur && /^#[0-9a-f]{6}$/i.test(mot.couleur)) carte.style.setProperty("--c", mot.couleur);
      const corps = document.createElement("div"), tete = document.createElement("small"), texte = document.createElement("p"), chute = document.createElement("i");
      tete.textContent = mot.source; texte.textContent = mot.texte; corps.append(tete, texte); carte.append(chute, corps); hote.append(carte);
      const g = { x, y, t: t + CHUTE, force: 0.75 + Math.random() * 0.35 }; gouttes.push(g); cartes.push({ el: carte, x, y, t: g.t, parti: false });
    };
    const lacher = (t: number) => {
      viser(); impact = t + 0.42; finale = document.createElement("div"); finale.className = "ouv-finale"; finale.style.cssText = `left:${centre.x}px;top:${centre.y}px`; hote.append(finale);
      gouttes.push({ x: centre.x, y: centre.y, t: impact, force: 2.6 });
    };
    const terminer = () => { if (fini) return; fini = true; cancelAnimationFrame(image); appel.abort(); delete html.dataset.ouverture; setJoue(false); };
    const passer = () => { const t = (performance.now() - debut) / 1000; if (impact === Infinity) { suivante = places.length; lacher(t - 0.3); } };

    const boucle = (now: number) => {
      const t = (now - debut) / 1000; image = requestAnimationFrame(boucle);
      while (suivante < places.length && instants[suivante] <= t) poser(t);
      if (impact === Infinity && t >= derniere) lacher(t);
      const o = (t - impact) / OUVRIR, max = Math.hypot(Math.max(centre.x, w() - centre.x), Math.max(centre.y, h() - centre.y)) + 90, rayon = o <= 0 ? -1 : max * Math.pow(Math.min(1, o), 1.55);
      if (o > 0 && html.dataset.ouverture === "pleine") { html.dataset.ouverture = "onde"; el.classList.add("leaving"); finale?.remove(); }
      for (const c of cartes) {
        if (c.parti) continue;
        // L'onde passe : la notification rend sa place à l'eau.
        if (rayon > Math.hypot(c.x - centre.x, c.y - centre.y) - 90) { c.parti = true; c.el.classList.add("coule"); continue; }
        if (t > c.t) { const s = soulever(c.x, c.y, t, gouttes, c.t); c.el.style.transform = `translate(-50%,-50%) translate3d(${(s.bx * 5).toFixed(2)}px,${(-s.h * 9).toFixed(2)}px,0) rotate(${(s.bx * s.h * 2.4).toFixed(2)}deg)`; }
      }
      eau?.peindre(w(), h(), t, centre, rayon, gouttes);
      if (!eau && o > 0) el.style.opacity = String(Math.max(0, 1 - o));
      if (o >= 1) terminer();
    };
    image = requestAnimationFrame((n) => { debut = n; boucle(n); });
    const touche = (e: KeyboardEvent) => { if (e.key !== "Tab") passer(); };
    el.addEventListener("pointerdown", passer); window.addEventListener("keydown", touche);
    return () => { cancelAnimationFrame(image); appel.abort(); eau?.jeter(); el.removeEventListener("pointerdown", passer); window.removeEventListener("keydown", touche); };
  }, [joue]);

  if (!joue) return null;
  return (
    <div ref={racine} className="opening-overlay">
      <canvas ref={toile} aria-hidden="true" />
      <div ref={scene} className="ouv-scene" aria-hidden="true" />
      <button type="button" className="ouv-passer">Passer</button>
    </div>
  );
}
