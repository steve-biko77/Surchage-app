"use client";
import { useEffect, useRef } from "react";

export type HumeurAcolyte = "attente" | "ecoute" | "nuit" | "complet" | "panne";
type Forme = HumeurAcolyte | "noyau" | "eclat";
type Point = [x: number, y: number, z: number];

const N = 230;
const OR = Math.PI * (3 - Math.sqrt(5));
/** Hasard fixe par point : la même matière d'une forme à l'autre, sans scintiller. */
const graine = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

const LUNE: Point[] = [];
for (let i = 0; LUNE.length < N; i++) {
  const x = graine(i, 1) * 2 - 1, y = graine(i, 2) * 2 - 1;
  if (x * x + y * y < 0.86 && (x - 0.44) ** 2 + (y + 0.2) ** 2 > 0.52) LUNE.push([x, y, (graine(i, 3) - 0.5) * 0.3]);
}

function sphere(i: number, t: number, r: number): Point {
  const y = 1 - (2 * (i + 0.5)) / N, a = i * OR + t * 0.35, c = Math.sqrt(1 - y * y);
  return [Math.cos(a) * c * r, y * r, Math.sin(a) * c * r];
}

/** Où va le point i dans chaque forme. Toutes les formes partagent les mêmes N points. */
function cible(forme: Forme, i: number, t: number): Point {
  switch (forme) {
    case "attente": return sphere(i, t, 0.74 + Math.sin(t * 1.5) * 0.035);
    case "noyau": return sphere(i, t * 6, 0.24);
    case "eclat": { const a = i * OR, r = 0.9 + graine(i, 4) * 0.42; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }
    case "nuit": { const [x, y, z] = LUNE[i]; return [x * 0.95, y * 0.95 + Math.sin(t * 0.8) * 0.03, z]; }
    case "panne": return [(graine(i, 5) - 0.5) * 1.7, 0.72 + graine(i, 6) * 0.13, (graine(i, 7) - 0.5) * 0.5];
    case "ecoute": {
      // Cinq cordes qui vibrent.
      const x = (Math.floor(i / 5) / (N / 5 - 1)) * 2 - 1, corde = (i % 5) - 2;
      return [x * 0.95, corde * 0.13 + Math.sin(x * 5 + t * 5 + corde * 0.7) * 0.34 * Math.cos((x * Math.PI) / 2), corde * 0.2];
    }
    case "complet": {
      // Un coeur dense et deux orbites croisées.
      if (i < 90) { const y = 1 - (2 * (i + 0.5)) / 90, a = i * OR + t * 0.6, c = Math.sqrt(1 - y * y); return [Math.cos(a) * c * 0.36, y * 0.36, Math.sin(a) * c * 0.36]; }
      const sens = i % 2 ? 1 : -1, a = ((i - 90) / (N - 90)) * Math.PI * 2 + t * 0.7 * sens, x = Math.cos(a) * 0.98, z = Math.sin(a) * 0.98;
      const p = 0.95 * sens;
      return [x * Math.cos(p) - z * 0.34 * Math.sin(p), x * Math.sin(p) + z * 0.34 * Math.cos(p), z * 0.94];
    }
  }
}

const rvb = (hex: string): Point => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)) as Point;
const REPOS: Point = [168, 214, 240];

/**
 * L'acolyte : une seule matière de points qui change de forme selon le moment.
 * Chaque discipline possède une part des points ; elle prend sa couleur une fois validée.
 * `couleurs` : couleur (#rrggbb) si validée, null sinon. `eclat` : compteur, +1 rejoue la validation.
 */
export function Acolyte({ humeur = "attente", couleurs = [], eclat = 0, taille = 68, anime = true }: {
  humeur?: HumeurAcolyte; couleurs?: (string | null)[]; eclat?: number; taille?: number; anime?: boolean;
}) {
  const toile = useRef<HTMLCanvasElement>(null);
  const props = useRef({ humeur, couleurs, eclat });
  const redessiner = useRef<() => void>(() => {});
  useEffect(() => { props.current = { humeur, couleurs, eclat }; redessiner.current(); });

  useEffect(() => {
    const el = toile.current, ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = el.height = Math.round(taille * dpr);
    const fige = !anime || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pos = Array.from({ length: N }, (_, i) => (fige ? cible(props.current.humeur, i, 0) : cible("eclat", i, 0)));
    const vit = Array.from({ length: N }, () => [0, 0, 0]);
    const teinte = Array.from({ length: N }, () => [...REPOS]);
    let t = 0, avant = performance.now(), image = 0, visible = true;
    let vu = props.current.eclat, depuis = Infinity, regardX = 0, regardY = 0, versX = 0, versY = 0;

    const peindre = (dt: number) => {
      const { humeur: h, couleurs: c, eclat: e } = props.current;
      if (e !== vu) { vu = e; depuis = 0; }
      depuis += dt;
      // Une validation : la matière se ramasse, éclate, puis reprend sa forme.
      const forme: Forme = fige || depuis > 0.72 ? h : depuis < 0.36 ? "noyau" : "eclat";
      regardX += (versX - regardX) * Math.min(1, dt * 5); regardY += (versY - regardY) * Math.min(1, dt * 5);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, taille, taille);
      const R = taille * 0.36, sx = Math.sin(regardX * 0.5), cx = Math.cos(regardX * 0.5);
      for (let i = 0; i < N; i++) {
        const but = cible(forme, i, t), p = pos[i], v = vit[i], couleur = c.length ? c[i % c.length] : null;
        const vers = couleur ? rvb(couleur) : REPOS, raideur = (forme === "eclat" ? 90 : 55) * (0.6 + graine(i, 8) * 0.8);
        for (let k = 0; k < 3; k++) {
          if (fige) { p[k] = but[k]; teinte[i][k] = vers[k]; continue; }
          v[k] = (v[k] + (but[k] - p[k]) * raideur * dt) * Math.exp(-dt * 9);
          p[k] += v[k] * dt;
          teinte[i][k] += (vers[k] - teinte[i][k]) * Math.min(1, dt * 5);
        }
        const x = p[0] * cx + p[2] * sx, z = p[2] * cx - p[0] * sx, pres = Math.max(0, Math.min(1, (z + 1) / 2));
        const clair = couleur ? 0.28 : 0;
        const [r, g, b] = teinte[i].map((n) => Math.round(n + (255 - n) * clair));
        ctx.globalAlpha = (couleur ? 0.5 : 0.28) + pres * 0.5;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.arc(taille / 2 + x * R + regardX * 4, taille / 2 + p[1] * R + regardY * 4, (0.5 + pres * 0.7) * (taille / 84) * (couleur ? 1.15 : 1), 0, 6.3);
        ctx.fill();
      }
    };
    const boucle = () => {
      image = requestAnimationFrame(boucle);
      const m = performance.now(), dt = Math.min((m - avant) / 1000, 0.033);
      avant = m;
      if (!visible || document.hidden) return;
      t += dt; peindre(dt);
    };
    // Il regarde vers le curseur, où qu'il soit sur la page.
    const suivre = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2, d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / 260) / d;
      versX = dx * f; versY = dy * f;
    };
    const vue = new IntersectionObserver(([x]) => { visible = x.isIntersecting; });
    if (fige) { redessiner.current = () => peindre(0); peindre(0); }
    else { vue.observe(el); window.addEventListener("pointermove", suivre, { passive: true }); boucle(); }
    return () => { cancelAnimationFrame(image); vue.disconnect(); window.removeEventListener("pointermove", suivre); redessiner.current = () => {}; };
  }, [taille, anime]);

  return <canvas ref={toile} className="acolyte" data-humeur={humeur} style={{ width: taille, height: taille }} aria-hidden="true" />;
}
