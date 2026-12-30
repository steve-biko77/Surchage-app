"use client";
import { useEffect, useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { tracer } from "./traceur";

/** Garder cette liste identique à celle de ame.css (« Pages : ce qui se dessine »). */
const CARTES = ".wdg, .panel, .stat, .week-day, .disc-card, .disc-nouvelle, .parcours-map, .biblio-cadre, .idees-saisie, .idees-liste > li, .journal-archive-toolbar, .journal-archive-empty, .journal-reader-entry, .achievement-rank, .achievement-section";
const TITRES = ".page-head > div:first-child, .achievements-head";
const avantPeinture = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Chaque page se dessine à l'arrivée : le fil part du point allumé dans la
 * navigation. Plus rapide que dans le lobby, car on vient ici pour agir ; le
 * moindre clic termine le dessin.
 */
export default function ImpressionPage() {
  const chemin = usePathname();
  avantPeinture(() => {
    const html = document.documentElement, liberer = () => { delete html.dataset.trace; };
    if (chemin.startsWith("/lobby") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { liberer(); return; }
    const page = document.querySelector<HTMLElement>(".content"); if (!page) { liberer(); return; }
    const titre = page.querySelector<HTMLElement>(TITRES), attente = new Set([...page.querySelectorAll<HTMLElement>(CARTES)].filter((p) => !p.parentElement?.closest(CARTES)));
    for (const el of attente) el.dataset.trace = "attente";
    if (titre) titre.dataset.trace = "attente";
    liberer();
    const actifs = new Set<() => void>(); let vivant = true, commence = false, image = 0;
    const lancer = (o: Parameters<typeof tracer>[0]) => { const stop = tracer({ ...o, fin: () => actifs.delete(stop) }); actifs.add(stop); };
    const origine = () => {
      const lien = document.querySelector(".sidebar .sb-item.active"), r = lien?.getBoundingClientRect();
      if (r?.width) return { x: document.querySelector(".sidebar")!.getBoundingClientRect().right, y: r.top + r.height / 2 };
      const t = (titre ?? page).getBoundingClientRect(); return { x: 0, y: t.top + 10 };
    };
    // La bibliothèque attend que ses livres soient posés, sinon on imprimerait une étagère vide.
    const prete = (el: HTMLElement) => !el.matches(".biblio-cadre") || !!el.querySelector("canvas") || performance.now() > limite;
    const limite = performance.now() + 5000;
    const regarder = () => {
      image = 0; if (!vivant) return;
      if (document.querySelector(".opening-overlay:not(.leaving)")) { image = requestAnimationFrame(regarder); return; }
      const vus = [...attente].filter((el) => el.isConnected && prete(el) && el.getBoundingClientRect().top < window.innerHeight * (commence ? 0.92 : 1));
      for (const el of vus) attente.delete(el);
      if (!commence) { commence = true; if (titre || vus.length) lancer({ duree: 1.9, titre, pieces: vus, origine, cadence: 0.07 }); }
      else if (vus.length) lancer({ duree: 1.6, pieces: vus, cadence: 0.07 });
      if ([...attente].some((el) => el.matches(".biblio-cadre"))) image = requestAnimationFrame(regarder);
    };
    const demander = () => { if (!image) image = requestAnimationFrame(regarder); };
    const montrer = (el: HTMLElement) => { attente.delete(el); delete el.dataset.trace; };
    const finir = () => { for (const s of [...actifs]) s(); };
    const focus = (e: FocusEvent) => { finir(); const el = (e.target as Element | null)?.closest<HTMLElement>("[data-trace]"); if (el) montrer(el); };
    const tout = () => { finir(); for (const el of [...attente]) montrer(el); };
    // La bibliothèque arrive après la page (3D chargée à part).
    const arrivee = new MutationObserver(() => { for (const el of page.querySelectorAll<HTMLElement>(".biblio-cadre:not([data-vu])")) { el.dataset.vu = ""; if (performance.now() < limite) { el.dataset.trace = "attente"; attente.add(el); demander(); } } });
    arrivee.observe(page, { childList: true, subtree: true });
    demander();
    window.addEventListener("scroll", demander, { passive: true }); window.addEventListener("resize", demander); page.addEventListener("pointerdown", finir); page.addEventListener("focusin", focus); window.addEventListener("beforeprint", tout);
    return () => {
      vivant = false; cancelAnimationFrame(image); arrivee.disconnect(); tout(); if (titre) delete titre.dataset.trace;
      window.removeEventListener("scroll", demander); window.removeEventListener("resize", demander); page.removeEventListener("pointerdown", finir); page.removeEventListener("focusin", focus); window.removeEventListener("beforeprint", tout);
    };
  }, [chemin]);
  return null;
}
