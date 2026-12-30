/**
 * Le geste du site : une ligne de lumière écrit le titre, trace le volume des
 * cartes, puis une buse dépose leur contenu couche par couche, de bas en haut.
 * Un seul moteur et une seule toile (posée sur la fenêtre, le temps du dessin)
 * pour le lobby et toutes les pages.
 */
type Point = { x: number; y: number };
export type Commande = {
  duree: number; pieces: HTMLElement[]; titre?: HTMLElement | null;
  /** D'où part le fil. Absent : les cartes se tracent sans fil. */
  origine?: () => Point | null;
  /** Décalage entre deux cartes, en secondes. */
  cadence?: number;
  fin?: () => void;
};
type Piece = { el: HTMLElement; bas: number; pied: number; r: number; d: number };
type Travail = Commande & { debut: number; plan: Piece[]; largeur: number; encre: Palette; finir: () => void };
type Palette = { op: GlobalCompositeOperation; vif: string; lueur: string; coeur: string; milieu: string; ligne: string; couche: (f: number) => string };

const COUCHE = 5;
/** Dans la nuit, on dessine à la lumière ; sur le papier du rapport, à l'encre. */
const LUMIERE: Palette = { op: "lighter", vif: "255,227,189", lueur: "255,143,51", coeur: "255,248,235", milieu: "255,201,135", ligne: "255,240,218", couche: (f) => `255,${Math.round(120 + 110 * f)},${Math.round(40 + 150 * f * f)}` };
const ENCRE: Palette = { op: "source-over", vif: "29,127,224", lueur: "74,163,245", coeur: "12,84,158", milieu: "29,127,224", ligne: "15,95,174", couche: () => "74,163,245" };

const borne = (x: number) => Math.max(0, Math.min(1, x));
const doux = (x: number) => { x = borne(x); return x * x * (3 - 2 * x); };
const phase = (t: number, a: number, b: number) => borne((t - a) / (b - a));

const travaux = new Set<Travail>();
let toile: HTMLCanvasElement | null = null, c: CanvasRenderingContext2D, image = 0, vw = 0, vh = 0;

function ajuster() {
  if (!toile) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5); vw = window.innerWidth; vh = window.innerHeight;
  toile.width = Math.round(vw * dpr); toile.height = Math.round(vh * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineCap = "round";
}
function ouvrir(): boolean {
  if (toile) return true;
  const t = document.createElement("canvas"), x = t.getContext("2d"); if (!x) return false;
  t.className = "impression-toile"; t.setAttribute("aria-hidden", "true"); toile = t; c = x; document.body.append(t); ajuster(); window.addEventListener("resize", ajuster);
  image = requestAnimationFrame(boucle); return true;
}
function boucle(now: number) {
  c.clearRect(0, 0, vw, vh);
  for (const t of [...travaux]) { const s = (now - t.debut) / 1000; if (s > t.duree * 1.13) t.finir(); else dessiner(t, Math.max(0, s) * (3 / t.duree)); }
  if (travaux.size) { image = requestAnimationFrame(boucle); return; }
  toile?.remove(); toile = null; window.removeEventListener("resize", ajuster);
}

/** Lance un dessin et renvoie de quoi le terminer d'un coup. */
export function tracer(o: Commande): () => void {
  const largeur = o.titre ? Math.max(40, ...[...o.titre.children].map((e) => { const p = document.createRange(); p.selectNodeContents(e); return p.getBoundingClientRect().width; })) : 0;
  const plan = o.pieces.map((el, i) => {
    const r = el.getBoundingClientRect(), visible = Math.max(Math.min(60, r.height), Math.min(r.height, window.innerHeight - r.top + 40));
    return { el, bas: visible, pied: visible, r: parseFloat(getComputedStyle(el).borderRadius) || 6, d: Math.min(0.4, i * (o.cadence ?? 0.09)) };
  });
  const t: Travail = {
    ...o, plan, largeur, debut: performance.now(), encre: (o.titre ?? o.pieces[0])?.closest(".rapport") ? ENCRE : LUMIERE,
    finir: () => {
      if (!travaux.delete(t)) return;
      if (o.titre) { o.titre.style.clipPath = ""; }
      for (const el of o.pieces) { el.style.clipPath = ""; el.style.borderColor = ""; }
      o.fin?.();
    },
  };
  travaux.add(t);
  if (!ouvrir()) t.finir(); else dessiner(t, 0);
  // À partir d'ici c'est le tracé qui découpe, plus la feuille de style.
  for (const el of [o.titre, ...o.pieces]) if (el) delete el.dataset.trace;
  return t.finir;
}

function halo(e: Palette, x: number, y: number, r: number, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${e.coeur},${a})`); g.addColorStop(0.16, `rgba(${e.milieu},${a * 0.75})`); g.addColorStop(0.5, `rgba(${e.lueur},${a * 0.2})`); g.addColorStop(1, `rgba(${e.lueur},0)`);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}
function trait(e: Palette, chemin: Path2D, long: number, p: number, a: number, large = 1.4) {
  if (p <= 0 || a <= 0) return; c.setLineDash([long * p, long * 2]);
  c.strokeStyle = `rgba(${e.lueur},${a * 0.22})`; c.lineWidth = large * 6; c.stroke(chemin); c.strokeStyle = `rgba(${e.vif},${a})`; c.lineWidth = large; c.stroke(chemin); c.setLineDash([]);
}

/** `t` court de 0 à 3, quelle que soit la durée réelle. */
function dessiner(T: Travail, t: number) {
  const e = T.encre, o = T.origine?.() ?? null, tr = T.titre?.getBoundingClientRect(), rects = T.plan.map((k) => k.el.getBoundingClientRect());
  c.globalCompositeOperation = e.op;
  // 1. Le titre s'écrit de gauche à droite.
  if (T.titre && tr) {
    const p = doux(phase(t, 0.1, 1.05)), large = Math.min(tr.width, T.largeur + 14), x = tr.left + large * p;
    T.titre.style.clipPath = p < 1 ? `inset(-20% ${tr.width - large * p}px -30% -20px)` : "";
    if (p > 0 && p < 1) { const h = tr.height; c.fillStyle = `rgba(${e.vif},.9)`; c.fillRect(x, tr.top + 4, 1.5, h - 8); halo(e, x, tr.top + h * (0.35 + 0.3 * Math.sin(t * 34)), 34, 0.85); }
  }
  T.plan.forEach((k, i) => {
    const { left: X, top: haut, width: L, height: h } = rects[i], u = t - k.d, B = haut + h, r = Math.min(k.r, 24, h / 2, L / 2), fin = doux(phase(u, 2.45, 2.95));
    // La base reste au bas de l'écran si l'on défile : rien n'arrive déjà fini.
    k.bas = Math.max(k.bas, Math.min(h, vh - haut + 12));
    const pp = phase(u, 0.95, 2.75), front = haut + k.bas - Math.floor((k.bas * pp) / COUCHE) * COUCHE;
    k.el.style.clipPath = pp >= 1 ? "" : `inset(${Math.max(0, Math.min(h, front - haut))}px 0 0 0)`;
    k.el.style.borderColor = u > 0.4 && fin < 1 ? "transparent" : "";
    // 2. Un fil quitte la ligne et rejoint le pied de la première carte.
    if (!i && o) {
      const cible = haut + Math.min(k.pied, h) - r, f = new Path2D(); f.moveTo(o.x, o.y); f.bezierCurveTo(o.x + (X - o.x) * 0.15, o.y + (cible - o.y) * 0.55, o.x + (X - o.x) * 0.35, cible, X, cible);
      trait(e, f, Math.hypot(X - o.x, cible - o.y) * 1.25, doux(phase(u, 0.05, 0.6)), 1 - doux(phase(u, 2.5, 3)), 1.5);
    }
    if (B < -40 || haut > vh + 40) return;
    // 3. Le volume : deux traits partent du pied et se rejoignent en haut à droite.
    const v = doux(phase(u, 0.45, 1.5)), P = Math.min(16, h * 0.12), demi = L + h;
    if (v > 0 && fin < 1) {
      const g1 = new Path2D(); g1.moveTo(X, B - r); g1.lineTo(X, haut + r); g1.arcTo(X, haut, X + r, haut, r); g1.lineTo(X + L - r, haut);
      const g2 = new Path2D(); g2.moveTo(X, B - r); g2.arcTo(X, B, X + r, B, r); g2.lineTo(X + L - r, B); g2.arcTo(X + L, B, X + L, B - r, r); g2.lineTo(X + L, haut + r); g2.arcTo(X + L, haut, X + L - r, haut, r);
      trait(e, g1, demi, v, 1 - fin); trait(e, g2, demi, v, 1 - fin);
      const fond = v * (1 - doux(phase(u, 1.9, 2.6))) * 0.42;
      if (fond > 0.01) { const dos = new Path2D(); dos.rect(X + P, haut - P, L, h); for (const [a, b] of [[X, haut], [X + L, haut], [X, B], [X + L, B]]) { dos.moveTo(a, b); dos.lineTo(a + P, b - P); } trait(e, dos, demi * 2 + 200, v, fond, 0.8); }
      if (v < 1) { const s = demi * v, coin = r * 0.43, a: [number, number] = s < h ? [X, B - s] : [Math.min(X + L, X + s - h + coin), haut], b: [number, number] = s < L ? [Math.min(X + L, X + s + coin), B] : [X + L, B - (s - L)]; halo(e, ...a, 26, 0.9); halo(e, ...b, 26, 0.9); }
    }
    // 4. Les couches, de bas en haut ; les dernières déposées refroidissent.
    if (pp > 0 && pp < 1) {
      const q = pp * Math.max(5, Math.min(22, k.bas / 26)), sens = Math.floor(q) % 2, av = q - Math.floor(q), bx = X + 6 + (L - 12) * (sens ? 1 - av : av);
      c.save(); c.beginPath(); c.roundRect(X, haut, L, h, r); c.clip();
      for (let n = 0; n < 15; n++) { const y = front + n * COUCHE; if (y > B) break; const f = 1 - n / 15; c.fillStyle = `rgba(${e.couche(f)},${0.34 * f * f})`; c.fillRect(X, y, L, n ? 1 : 1.6); }
      const g = c.createLinearGradient(0, front, 0, front + 90); g.addColorStop(0, `rgba(${e.lueur},.13)`); g.addColorStop(1, `rgba(${e.lueur},0)`); c.fillStyle = g; c.fillRect(X, front, L, 90);
      c.fillStyle = `rgba(${e.ligne},.95)`; if (sens) c.fillRect(bx, front - 1, X + L - bx, 2); else c.fillRect(X, front - 1, bx - X, 2);
      c.restore();
      halo(e, bx, front, Math.min(46, 20 + h * 0.2), 1); c.fillStyle = `rgba(${e.vif},.5)`; c.fillRect(bx - 0.5, front - 30, 1, 28);
    }
    // 5. La carte refroidit d'un coup.
    const eclat = phase(t, 2.7, 2.8) * (1 - phase(t, 2.8, 3.35));
    if (eclat > 0) { c.strokeStyle = `rgba(${e.milieu},${eclat * 0.8})`; c.lineWidth = 1.5; c.beginPath(); c.roundRect(X, haut, L, h, r); c.stroke(); }
  });
}
