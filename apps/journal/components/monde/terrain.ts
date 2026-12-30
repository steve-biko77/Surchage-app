/** Le relief du voyage : montagne, forêt, lac, sur une seule bande de terre. Partagé par le sol, les arbres et la caméra. */
const G = (() => { let s = 1337; const p = new Uint8Array(512), b = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [b[i], b[j]] = [b[j], b[i]]; } for (let i = 0; i < 512; i++) p[i] = b[i & 255]; return p; })();
const adoucir = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const pente = (h: number, x: number, y: number) => ((h & 1 ? -x : x) + (h & 2 ? -y : y)) * (h & 4 ? 1 : 0.7);
export function bruit(x: number, y: number) {
  const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = adoucir(a), v = adoucir(b), i = X & 255, j = Y & 255, k = (m: number, n: number) => G[G[i + m] + j + n];
  const l = pente(k(0, 0), a, b) * (1 - u) + pente(k(1, 0), a - 1, b) * u, m = pente(k(0, 1), a, b - 1) * (1 - u) + pente(k(1, 1), a - 1, b - 1) * u;
  return l * (1 - v) + m * v;
}
export const passage = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mou = (x: number, y: number, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += bruit(x, y) * a; x = x * 2.03 + 17; y = y * 2.03 + 9; a *= 0.5; } return s; };
/** Crêtes : chaque octave ne creuse que là où la précédente a déjà taillé, d'où des arêtes et des vallons. */
function cretes(x: number, y: number) { let s = 0, a = 0.55, poids = 1; for (let i = 0; i < 6; i++) { let n = 1 - Math.abs(bruit(x, y)) * 1.7; n *= n; n *= poids; poids = Math.max(0, Math.min(1, n * 1.7)); s += n * a; x = x * 2.07 + 31; y = y * 2.07 + 11; a *= 0.48; } return s; }

/** La vallée que suivent les faisceaux et la caméra. La même formule vit dans les shaders (voir VALLEE). */
export const vallee = (z: number) => Math.sin(z * 0.045) * 6;
export const NB_FAISCEAUX = 8;
export const VALLEE = /* glsl */ `
float vallee(float z){ return sin(z*.045)*6.; }
float faisceau(int i,float z){ float k=float(i); return vallee(z)+(k-3.5)*(.55+.45*sin(z*.05+k*1.9))+sin(z*(.11+k*.013)+k*2.4)*1.15; }`;
export const faisceau = (i: number, z: number) => vallee(z) + (i - 3.5) * (0.55 + 0.45 * Math.sin(z * 0.05 + i * 1.9)) + Math.sin(z * (0.11 + i * 0.013) + i * 2.4) * 1.15;

export const SOMMET = { x: 17, z: -52 };
export function hauteur(x: number, z: number): number {
  const loin = Math.abs(x - vallee(z)), flanc = passage(3.5, 30, loin), mont = passage(-98, -62, z), eau = passage(-146, -166, z);
  const c = cretes(x * 0.021 + 3, z * 0.021), menu = mou(x * 0.13, z * 0.13);
  const d = Math.hypot(x - SOMMET.x, (z - SOMMET.z) * 1.05), pic = Math.pow(Math.max(0, 1 - d / 27), 1.35) * 25 * (0.78 + c * 0.34);
  const montagne = flanc * (c * 24 - 3) + pic + menu * 1.5 * (0.25 + flanc), foret = flanc * (c * 7) + menu * 1.6 * (0.25 + flanc) + 0.5;
  const rive = passage(24, 58, Math.abs(x + 2) + menu * 9), lac = -2.6 + rive * (c * 30 + 4);
  return (montagne * mont + foret * (1 - mont)) * (1 - eau) + lac * eau;
}
