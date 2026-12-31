import brut from "./modele.json";

/**
 * Le petit réseau qui lit les phrases (voir entrainement/). Il étiquette
 * chaque mot (à faire, fait, projet, idée, quand) et donne l'intention du
 * message. Tout est du calcul pur : navigateur, bureau ou téléphone, sans réseau.
 */
export type Intention = "contenu" | "corrige" | "retire" | "question" | "rien";
export type Jeton = { mot: string; debut: number; fin: number };
export type Etiquette = "O" | "W" | `${"B" | "I"}${"T" | "F" | "P" | "I"}`;

const { B, D, H, K } = brut, TAGS = brut.tags as Etiquette[], INTENTIONS = brut.intentions as Intention[];
export const VERBES = brut.verbes as Record<string, string>;
export const L_MAX = 160;

export const normaliser = (s: string) => s.toLowerCase().replace(/œ/g, "oe").replace(/’/g, "'").normalize("NFD").replace(/\p{M}/gu, "");
export function decouper(texte: string): Jeton[] {
  return [...texte.normalize("NFC").matchAll(/\d+\s?[h:]\s?\d*(?!\p{L})|\d+|\p{L}+|[^\p{L}\p{N}\s]/giu)].map((m) => ({ mot: normaliser(m[0]).replace(/\s/g, ""), debut: m.index, fin: m.index + m[0].length }));
}

type Matrice = Float32Array;
let P: Record<string, Matrice> | null = null;
function poids() {
  if (P) return P;
  P = {};
  for (const [nom, { e, d }] of Object.entries(brut.poids as Record<string, { e: number; d: string }>)) {
    const s = atob(d), v = new Float32Array(s.length);
    for (let i = 0; i < s.length; i++) { const o = s.charCodeAt(i); v[i] = (o > 127 ? o - 256 : o) * e; }
    P[nom] = v;
  }
  return P;
}
const hacher = (s: string) => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ (s.charCodeAt(i) & 255), 16777619) >>> 0; return 1 + (x % (B - 1)); };
const vus = new Map<string, number[]>();
function traits(mot: string): number[] {
  let t = vus.get(mot); if (t) return t;
  const w = mot.replace(/\d/g, "#"), m = `<${w}>`; t = [hacher(`=${w}`)];
  for (const n of [3, 4]) for (let i = 0; i + n <= m.length; i++) t.push(hacher(m.slice(i, i + n)));
  t = t.slice(0, K); if (vus.size > 5000) vus.clear(); vus.set(mot, t); return t;
}
/** x : n lignes de `de` valeurs. Convolution de largeur 3, écartée de `pas`. */
function convoluer(x: Matrice, n: number, de: number, w: Matrice, b: Matrice, pas: number): Matrice {
  const y = new Float32Array(n * H);
  for (let i = 0; i < n; i++) {
    for (let v = 0; v < 3; v++) {
      const j = i + (v - 1) * pas; if (j < 0 || j >= n) continue;
      for (let c = 0; c < de; c++) { const a = x[j * de + c]; if (a) { const o = (v * de + c) * H; for (let k = 0; k < H; k++) y[i * H + k] += a * w[o + k]; } }
    }
    for (let k = 0; k < H; k++) y[i * H + k] = Math.max(0, y[i * H + k] + b[k]);
  }
  return y;
}

export function lire(jetons: Jeton[]): { etiquettes: Etiquette[]; intention: Intention; certitude: number } {
  const n = Math.min(jetons.length, L_MAX); if (!n) return { etiquettes: [], intention: "rien", certitude: 1 };
  const p = poids(), e = new Float32Array(n * D);
  for (let i = 0; i < n; i++) { const t = traits(jetons[i].mot), r = Math.sqrt(t.length); for (const h of t) for (let k = 0; k < D; k++) e[i * D + k] += p.E[h * D + k] / r; }
  const a = convoluer(e, n, D, p.c0, p.b0, 1);
  for (const [w, b, pas] of [[p.c1, p.b1, 2], [p.c2, p.b2, 4]] as [Matrice, Matrice, number][]) { const r = convoluer(a, n, H, w, b, pas); for (let i = 0; i < a.length; i++) a[i] += r[i]; }
  const etiquettes = Array.from({ length: n }, (_, i) => { let m = -Infinity, q = 0; for (let t = 0; t < TAGS.length; t++) { let s = p.bT[t]; for (let k = 0; k < H; k++) s += a[i * H + k] * p.T[k * TAGS.length + t]; if (s > m) { m = s; q = t; } } return TAGS[q]; });
  const z = new Float32Array(2 * H); for (let k = 0; k < H; k++) { let s = 0, m = -Infinity; for (let i = 0; i < n; i++) { const x = a[i * H + k]; s += x; if (x > m) m = x; } z[k] = s / n; z[H + k] = m; }
  const notes = INTENTIONS.map((_, t) => { let s = p.bN[t]; for (let k = 0; k < 2 * H; k++) s += z[k] * p.N[k * INTENTIONS.length + t]; return s; });
  const max = Math.max(...notes), somme = notes.reduce((s, x) => s + Math.exp(x - max), 0);
  return { etiquettes, intention: INTENTIONS[notes.indexOf(max)], certitude: 1 / somme };
}
