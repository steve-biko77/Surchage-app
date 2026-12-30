"use client";
import { useEffect, useRef } from "react";
import { subscribeLobbyFrame } from "../lobbyScroll";
import { tracer } from "./traceur";

const CARTES = ".lobby-main-quest, .lobby-skill-panel, .lobby-stat-card, .lobby-missions-panel";

/** Un chapitre du lobby s'imprime chaque fois que la ligne descend jusqu'à lui, et s'efface quand on remonte au-dessus. */
export function Impression() {
  const repere = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const zone = repere.current?.closest<HTMLElement>(".journey-stop"), monde = zone?.closest<HTMLElement>(".journey-world");
    if (!zone || !monde || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pin = zone.querySelector<HTMLElement>("[data-journey-pin]")!, titre = zone.querySelector<HTMLElement>(".journey-heading")!;
    const pieces = [...zone.querySelectorAll<HTMLElement>(CARTES)].filter((p) => !p.parentElement?.closest(CARTES));
    if (!pieces.length) return;
    let etat: "attente" | "encours" | "fait" = "attente", arreter = () => {}, clavier = false;
    const poser = (e: typeof etat) => { etat = e; if (e === "fait") delete zone.dataset.impression; else zone.dataset.impression = e; };
    poser("attente");

    const desabonner = subscribeLobbyFrame(() => {
      const p = pin.getBoundingClientRect(), vh = window.innerHeight;
      if (etat === "attente") {
        const bas = zone.getBoundingClientRect().bottom;
        if (bas < 0) { poser("fait"); return; }
        if (p.top > vh * 0.8) return;
        // La tête de la ligne vient de toucher l'ancre, ou le visiteur est déjà plus loin.
        if (!(Number(monde.dataset.tete ?? NaN) >= p.top + window.scrollY || p.top < vh * 0.34)) return;
        poser("encours");
        arreter = tracer({ duree: 3, titre, pieces, fin: () => poser("fait"), origine: () => { const r = pin.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } });
      } else if (p.top > vh * 0.84 && !clavier) {
        // On est remonté au-dessus : l'encre se retire, prête à être redéposée.
        arreter(); poser("attente");
        for (const el of [titre, ...pieces]) if (el.getBoundingClientRect().top < vh) el.animate([{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 0 100% 0)" }], { duration: 320, easing: "ease-in" });
      }
    });
    // Au clavier, ce qui reçoit le focus est toujours visible.
    const entrer = () => { clavier = true; arreter(); poser("fait"); }, sortir = () => { clavier = false; };
    zone.addEventListener("focusin", entrer); zone.addEventListener("focusout", sortir);
    return () => { desabonner(); arreter(); poser("fait"); zone.removeEventListener("focusin", entrer); zone.removeEventListener("focusout", sortir); };
  }, []);
  return <span ref={repere} hidden />;
}
