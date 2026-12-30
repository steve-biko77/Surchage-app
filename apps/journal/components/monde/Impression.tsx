"use client";
import { useEffect, useRef } from "react";
import { subscribeLobbyFrame } from "../lobbyScroll";

const DUREE = 3; // secondes, du premier trait à l'objet fini
const COUCHE = 5; // px par couche imprimée
const borne = (x: number) => Math.max(0, Math.min(1, x));
const doux = (x: number) => { x = borne(x); return x * x * (3 - 2 * x); };
const phase = (t: number, a: number, b: number) => borne((t - a) / (b - a));
type Cadre = { el: HTMLElement; x: number; y: number; w: number; h: number; bas: number; pied: number; r: number; d: number };

/**
 * Le chapitre s'imprime comme un objet 3D quand la ligne de lumière l'atteint :
 * un fil quitte la ligne, trace le volume, puis une buse dépose les couches de
 * bas en haut et le contenu apparaît derrière elle. Une seule fois par visite ;
 * la toile n'existe que pendant l'impression.
 */
export function Impression() {
  const repere = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const zone = repere.current?.closest<HTMLElement>(".journey-stop"), monde = zone?.closest<HTMLElement>(".journey-world");
    if (!zone || !monde || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pin = zone.querySelector<HTMLElement>("[data-journey-pin]")!, titre = zone.querySelector<HTMLElement>(".journey-heading")!;
    const pieces = [...zone.querySelectorAll<HTMLElement>(".lobby-main-quest, .lobby-skill-panel, .lobby-stat-card, .lobby-missions-panel")].filter((p) => !p.parentElement?.closest(".lobby-main-quest, .lobby-skill-panel, .lobby-stat-card, .lobby-missions-panel"));
    if (!pieces.length) return;
    zone.dataset.impression = "attente";
    let toile: HTMLCanvasElement | null = null, ctx: CanvasRenderingContext2D | null = null, debut = 0, fini = false, largeurTitre = 600, cadres: Cadre[] = [], desabonner = () => {};

    const terminer = () => {
      if (fini) return; fini = true; desabonner();
      delete zone.dataset.impression;
      for (const el of [titre, ...pieces]) { el.style.clipPath = ""; el.style.borderColor = ""; }
      toile?.remove(); toile = null; zone.removeEventListener("focusin", terminer); window.removeEventListener("resize", terminer);
    };

    const lancer = (now: number) => {
      debut = now; zone.dataset.impression = "encours";
      const z = zone.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5), basVue = window.innerHeight - z.top;
      toile = document.createElement("canvas"); toile.className = "impression-toile"; toile.setAttribute("aria-hidden", "true");
      toile.width = Math.round(z.width * dpr); toile.height = Math.round(z.height * dpr); toile.style.width = `${z.width}px`; toile.style.height = `${z.height}px`;
      ctx = toile.getContext("2d"); if (!ctx) { terminer(); return; }
      ctx.scale(dpr, dpr); ctx.lineCap = "round"; ctx.globalCompositeOperation = "lighter"; zone.append(toile);
      largeurTitre = Math.max(...[...titre.children].map((e) => { const p = document.createRange(); p.selectNodeContents(e); return p.getBoundingClientRect().width; }));
      cadres = pieces.map((el, i) => {
        const r = el.getBoundingClientRect(), y = r.top - z.top, visible = Math.max(y + 60, Math.min(y + r.height, basVue + 40));
        // Une carte plus haute que l'écran commence à s'imprimer au bas de l'écran, pas hors de vue.
        return { el, x: r.left - z.left, y, w: r.width, h: r.height, bas: visible, pied: visible, r: parseFloat(getComputedStyle(el).borderRadius) || 14, d: Math.min(0.36, i * 0.09) };
      });
    };

    const halo = (x: number, y: number, r: number, a: number) => {
      const g = ctx!.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,248,235,${a})`); g.addColorStop(0.16, `rgba(255,201,135,${a * 0.75})`); g.addColorStop(0.5, `rgba(255,143,51,${a * 0.2})`); g.addColorStop(1, "rgba(255,122,26,0)");
      ctx!.fillStyle = g; ctx!.beginPath(); ctx!.arc(x, y, r, 0, 7); ctx!.fill();
    };
    const trait = (chemin: Path2D, long: number, p: number, a: number, large = 1.4) => {
      if (p <= 0 || a <= 0) return; const c = ctx!; c.setLineDash([long * p, long * 2]);
      c.strokeStyle = `rgba(255,143,51,${a * 0.22})`; c.lineWidth = large * 6; c.stroke(chemin); c.strokeStyle = `rgba(255,227,189,${a})`; c.lineWidth = large; c.stroke(chemin); c.setLineDash([]);
    };

    const dessiner = (t: number) => {
      const c = ctx!, z = zone.getBoundingClientRect(), pr = pin.getBoundingClientRect(), px = pr.left - z.left + pr.width / 2, py = pr.top - z.top + pr.height / 2;
      c.clearRect(0, 0, z.width, z.height);
      // 1. Le titre s'écrit de gauche à droite.
      const tr = titre.getBoundingClientRect(), tp = doux(phase(t, 0.1, 1.05)), large = Math.min(tr.width, largeurTitre + 14), tx = tr.left - z.left + large * tp;
      titre.style.clipPath = tp < 1 ? `inset(-20% ${tr.width - large * tp}px -30% -20px)` : "";
      if (tp > 0 && tp < 1) { const h = tr.height; c.fillStyle = "rgba(255,227,189,.9)"; c.fillRect(tx, tr.top - z.top + 4, 1.5, h - 8); halo(tx, tr.top - z.top + h * (0.35 + 0.3 * Math.sin(t * 34)), 34, 0.85); }

      for (const k of cadres) {
        const u = t - k.d;
        // On défile pendant l'impression : la base reste au bas de l'écran, rien n'arrive déjà fini.
        k.bas = Math.max(k.bas, Math.min(k.y + k.h, window.innerHeight - z.top + 12));
        const dernier = k.bas, haut = k.y, X = k.x, L = k.w;
        // 2. Un fil quitte la ligne et rejoint le pied de la pièce.
        if (k === cadres[0]) {
          const cible = Math.min(k.pied, haut + k.h) - k.r, f = new Path2D(); f.moveTo(px, py); f.bezierCurveTo(px + (X - px) * 0.15, py + (cible - py) * 0.55, px + (X - px) * 0.35, cible, X, cible);
          const long = Math.hypot(X - px, cible - py) * 1.25; trait(f, long, doux(phase(u, 0.05, 0.6)), 1 - doux(phase(u, 2.5, 3)), 1.5);
        }
        // 3. Le volume : deux traits partent du pied et se rejoignent en haut à droite, avec sa profondeur.
        const o = doux(phase(u, 0.45, 1.5)), fin = doux(phase(u, 2.45, 2.95)), r = Math.min(k.r, 24), B = haut + k.h, P = 16;
        const g1 = new Path2D(); g1.moveTo(X, B - r); g1.lineTo(X, haut + r); g1.arcTo(X, haut, X + r, haut, r); g1.lineTo(X + L - r, haut);
        const g2 = new Path2D(); g2.moveTo(X, B - r); g2.arcTo(X, B, X + r, B, r); g2.lineTo(X + L - r, B); g2.arcTo(X + L, B, X + L, B - r, r); g2.lineTo(X + L, haut + r); g2.arcTo(X + L, haut, X + L - r, haut, r);
        const demi = L + k.h; trait(g1, demi, o, 1 - fin); trait(g2, demi, o, 1 - fin);
        const fond = o * (1 - doux(phase(u, 1.9, 2.6))) * 0.42;
        if (fond > 0.01) { const dos = new Path2D(); dos.rect(X + P, haut - P, L, k.h); for (const [a, b] of [[X, haut], [X + L, haut], [X, B], [X + L, B]]) { dos.moveTo(a, b); dos.lineTo(a + P, b - P); } trait(dos, demi * 2 + 200, o, fond, 0.8); }
        if (o > 0 && o < 1) { const s = demi * o, v = k.h, coin = r * 0.43, a: [number, number] = s < v ? [X, B - s] : [Math.min(X + L, X + s - v + coin), haut], b: [number, number] = s < L ? [Math.min(X + L, X + s + coin), B] : [X + L, B - (s - L)]; halo(...a, 26, 0.9); halo(...b, 26, 0.9); }

        // 4. Les couches, de bas en haut. Derrière la buse, le contenu est là.
        const pp = phase(u, 0.95, 2.75), course = dernier - haut, brut = course * (pp < 1 ? pp : 1), front = dernier - Math.floor(brut / COUCHE) * COUCHE;
        k.el.style.clipPath = pp >= 1 ? "" : `inset(${Math.max(0, front - haut)}px 0 0 0)`;
        if (pp > 0 && pp < 1) {
          const passes = Math.max(9, Math.min(22, course / 26)), q = pp * passes, sens = Math.floor(q) % 2, av = q - Math.floor(q), bx = X + 6 + (L - 12) * (sens ? 1 - av : av);
          c.save(); c.beginPath(); c.roundRect(X, haut, L, k.h, r); c.clip();
          // Les dernières couches déposées refroidissent : blanc, ambre, braise.
          for (let i = 0; i < 15; i++) { const y = front + i * COUCHE; if (y > B) break; const f = 1 - i / 15; c.fillStyle = `rgba(255,${Math.round(120 + 110 * f)},${Math.round(40 + 150 * f * f)},${0.34 * f * f})`; c.fillRect(X, y, L, i ? 1 : 1.6); }
          const g = c.createLinearGradient(0, front, 0, front + 90); g.addColorStop(0, "rgba(255,154,61,.13)"); g.addColorStop(1, "rgba(255,154,61,0)"); c.fillStyle = g; c.fillRect(X, front, L, 90);
          // La couche en cours : posée derrière la buse, encore vide devant.
          c.fillStyle = "rgba(255,240,218,.95)"; if (sens) c.fillRect(bx, front - 1, X + L - bx, 2); else c.fillRect(X, front - 1, bx - X, 2);
          c.restore();
          halo(bx, front, 46, 1); c.fillStyle = "rgba(255,227,189,.5)"; c.fillRect(bx - 0.5, front - 30, 1, 28);
        }
        k.el.style.borderColor = u > 0.4 && fin < 1 ? "transparent" : "";
      }
      // 5. La pièce refroidit d'un coup.
      const eclat = phase(t, 2.7, 2.8) * (1 - phase(t, 2.8, DUREE + 0.35));
      if (eclat > 0) for (const k of cadres) { c.strokeStyle = `rgba(255,214,160,${eclat * 0.8})`; c.lineWidth = 1.5; c.beginPath(); c.roundRect(k.x, k.y, k.w, k.h, k.r); c.stroke(); }
    };

    desabonner = subscribeLobbyFrame((now) => {
      if (fini) return;
      if (!debut) {
        const p = pin.getBoundingClientRect(), vh = window.innerHeight; if (p.top > vh * 0.8 && zone.getBoundingClientRect().bottom > 0) return;
        // La tête de la ligne vient de toucher l'ancre (ou le visiteur est déjà plus loin).
        const tete = Number(monde.dataset.tete ?? NaN), touche = tete >= p.top + window.scrollY || p.top < vh * 0.34;
        if (!touche) return;
        if (zone.getBoundingClientRect().bottom < 0) { terminer(); return; }
        lancer(now); if (fini) return;
      }
      const t = (now - debut) / 1000; if (t > DUREE + 0.4) terminer(); else dessiner(t);
    });
    // Au clavier ou si la fenêtre change, tout est là tout de suite.
    zone.addEventListener("focusin", terminer); window.addEventListener("resize", terminer);
    return terminer;
  }, []);
  return <span ref={repere} hidden />;
}
