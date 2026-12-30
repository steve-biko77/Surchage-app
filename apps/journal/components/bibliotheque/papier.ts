import * as THREE from "three";
import type { Livre } from "@/lib/domain/bibliotheque";
import { resume } from "@/lib/domain/bibliotheque";

/** Tout ce qui est imprimé : tranches, couvertures, pages. Dessiné à la volée, aucune image à charger. */
export type Ligne = { t: string; x: number; y: number; genre: "surtitre" | "corps" };
export type Page = { genre: "titre" | "texte" | "vierge"; lignes: Ligne[]; folio?: number };

const PAPIER = "#efe4d0", ENCRE = "#2a1f15", ENCRE2 = "#8a6f52";
export const PW = 900, PH = 1290;

const toile = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")!] as const; };
const texture = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const melange = (hex: string, vers: string, k: number) => `#${new THREE.Color(hex).lerp(new THREE.Color(vers), k).getHexString()}`;

function couper(ctx: CanvasRenderingContext2D, texte: string, large: number): string[] {
  const sortie: string[] = [];
  for (const para of texte.split("\n")) {
    if (!para.trim()) { sortie.push(""); continue; }
    let ligne = "";
    for (let mot of para.trim().split(/\s+/)) {
      if (ctx.measureText(ligne ? `${ligne} ${mot}` : mot).width <= large) { ligne = ligne ? `${ligne} ${mot}` : mot; continue; }
      if (ligne) sortie.push(ligne);
      // Un mot plus large que la page (une adresse web) se coupe au lieu de déborder.
      while (ctx.measureText(mot).width > large) { let n = mot.length - 1; while (n > 1 && ctx.measureText(mot.slice(0, n)).width > large) n--; sortie.push(mot.slice(0, n)); mot = mot.slice(n); }
      ligne = mot;
    }
    sortie.push(ligne);
  }
  return sortie;
}

export function composer(livre: Livre, police: string, gros: boolean): Page[] {
  const [, ctx] = toile(8, 8);
  const corps = gros ? 44 : 35, inter = corps * 1.52, MX = 92, HAUT = 130, BAS = PH - 130, large = PW - MX * 2;
  const pages: Page[] = [{ genre: "titre", lignes: [] }];
  if (!livre.blocs.length) return [...pages, { genre: "vierge", lignes: [] }];
  let page: Page = { genre: "texte", lignes: [], folio: 1 }, y = HAUT;
  const tourner = () => { pages.push(page); page = { genre: "texte", lignes: [], folio: page.folio! + 1 }; y = HAUT; };
  for (const b of livre.blocs) {
    // Une date ne reste jamais seule en bas de page.
    if (y + 60 + inter * 2 > BAS) tourner();
    page.lignes.push({ t: b.surtitre, x: MX, y, genre: "surtitre" }); y += gros ? 62 : 54;
    ctx.font = `400 ${corps}px ${police}`;
    for (const t of couper(ctx, b.texte, large)) {
      if (y > BAS) tourner();
      if (t) page.lignes.push({ t, x: MX, y, genre: "corps" });
      y += t ? inter : inter * 0.55;
    }
    y += inter * 0.75;
  }
  if (page.lignes.length) pages.push(page);
  return pages;
}

export function imprimer(livre: Livre, page: Page | undefined, police: string, gros: boolean, cote: "g" | "d"): THREE.CanvasTexture {
  const [c, ctx] = toile(PW, PH);
  ctx.fillStyle = PAPIER; ctx.fillRect(0, 0, PW, PH);
  for (let i = 0; i < 900; i++) { ctx.fillStyle = i % 2 ? "#00000006" : "#ffffff10"; ctx.fillRect(Math.random() * PW, Math.random() * PH, 1 + Math.random() * 14, 1); }
  // L'ombre du pli, côté reliure.
  const g = cote === "d" ? ctx.createLinearGradient(0, 0, 210, 0) : ctx.createLinearGradient(PW, 0, PW - 210, 0);
  g.addColorStop(0, "#3a240f8c"); g.addColorStop(0.25, "#3a240f30"); g.addColorStop(1, "#3a240f00"); ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  if (!page) return texture(c);
  ctx.textBaseline = "alphabetic";
  if (page.genre === "titre") {
    ctx.textAlign = "center"; ctx.fillStyle = ENCRE;
    motif(ctx, livre, PW / 2, 400, 150, ENCRE, "#c4621f");
    let t = 112; ctx.font = `500 ${t}px ${police}`; while (ctx.measureText(livre.titre).width > PW - 170 && t > 40) ctx.font = `500 ${(t -= 4)}px ${police}`;
    ctx.fillText(livre.titre, PW / 2, 760);
    ctx.fillStyle = ENCRE2; ctx.font = `italic 400 42px ${police}`; ctx.fillText(livre.sousTitre, PW / 2, 832);
    ctx.font = `400 32px ${police}`; ctx.fillText(resume(livre), PW / 2, PH - 150);
  } else if (page.genre === "vierge") {
    ctx.textAlign = "center"; ctx.fillStyle = ENCRE2; ctx.font = `italic 400 ${gros ? 46 : 38}px ${police}`;
    ctx.fillText("Rien d’écrit ici.", PW / 2, PH / 2 - 30); ctx.fillText("La page attend.", PW / 2, PH / 2 + 32);
  } else {
    ctx.textAlign = "left";
    for (const l of page.lignes) {
      if (l.genre === "surtitre") { ctx.fillStyle = "#b0561b"; ctx.font = `600 ${gros ? 32 : 27}px ${police}`; ctx.fillText(l.t.charAt(0).toUpperCase() + l.t.slice(1), l.x, l.y, PW - 184); }
      else { ctx.fillStyle = ENCRE; ctx.font = `400 ${gros ? 44 : 35}px ${police}`; ctx.fillText(l.t, l.x, l.y); }
    }
    ctx.textAlign = "center"; ctx.fillStyle = ENCRE2; ctx.font = `400 26px ${police}`; ctx.fillText(String(page.folio), PW / 2, PH - 62);
  }
  return texture(c);
}

/** Le dessin de couverture vient des données : un mois montre ses jours, éclairés s'ils sont écrits. */
function motif(ctx: CanvasRenderingContext2D, l: Livre, cx: number, cy: number, r: number, trait: string, vif: string) {
  ctx.save(); ctx.translate(cx, cy); ctx.lineWidth = r * 0.028; ctx.strokeStyle = trait; ctx.fillStyle = trait; ctx.lineCap = "round";
  if (l.genre === "mois" && l.jours) {
    for (let j = 1; j <= l.jours.total; j++) {
      const a = ((j - 1) / l.jours.total) * Math.PI * 2 - Math.PI / 2, ecrit = l.jours.ecrits.includes(j), lon = ecrit ? 0.52 : 0.16;
      ctx.strokeStyle = ecrit ? vif : trait; ctx.globalAlpha = ecrit ? 1 : 0.5; ctx.lineWidth = r * (ecrit ? 0.05 : 0.03);
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.46, Math.sin(a) * r * 0.46); ctx.lineTo(Math.cos(a) * r * (0.46 + lon), Math.sin(a) * r * (0.46 + lon)); ctx.stroke();
    }
  } else if (l.genre === "idees") {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 - Math.PI / 2, k = 0.62 + ((i * 7) % 4) * 0.13;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); ctx.quadraticCurveTo(Math.cos(a + 0.28) * r * 0.6, Math.sin(a + 0.28) * r * 0.6, Math.cos(a) * r * k, Math.sin(a) * r * k); ctx.stroke();
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * (k + 0.09), Math.sin(a) * r * (k + 0.09), r * 0.035, 0, 7); ctx.fill();
    }
    ctx.fillStyle = vif; ctx.beginPath(); ctx.arc(0, 0, r * 0.13, 0, 7); ctx.fill();
  } else {
    // Une figure propre à chaque discipline, tirée de son nom.
    let s = 0; for (const c of l.titre) s = (s * 31 + c.charCodeAt(0)) % 9973;
    const p = 3 + (s % 5), q = 1 + ((s >> 3) % 3), n = 220;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath(); ctx.globalAlpha = 1 - k * 0.28;
      for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2 * q, d = r * (0.55 + 0.38 * Math.cos((p * a) / q)) * (1 - k * 0.2); const x = Math.cos(a) * d, y = Math.sin(a) * d; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function toileDeReliure(ctx: CanvasRenderingContext2D, w: number, h: number, couleur: string) {
  ctx.fillStyle = couleur; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 3) { ctx.fillStyle = y % 2 ? "#0000000d" : "#ffffff08"; ctx.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 3) { ctx.fillStyle = "#0000000b"; ctx.fillRect(x, 0, 1, h); }
}
const reliure = (l: Livre) => melange(l.couleur, "#1b120b", l.genre === "discipline" ? 0.3 : 0.1);
const clair = (hex: string) => { const c = new THREE.Color(hex); return c.r * 0.35 + c.g * 0.55 + c.b * 0.1 > 0.34; };

export function couverture(l: Livre, police: string) {
  const w = 512, h = 722, [c, ctx] = toile(w, h), fond = reliure(l), or = clair(fond) ? "#2a1608" : "#f3ddb8";
  toileDeReliure(ctx, w, h, fond);
  const g = ctx.createLinearGradient(0, 0, 60, 0); g.addColorStop(0, "#00000055"); g.addColorStop(0.6, "#00000018"); g.addColorStop(0.7, "#ffffff14"); g.addColorStop(1, "#ffffff00"); ctx.fillStyle = g; ctx.fillRect(0, 0, 60, h);
  ctx.textAlign = "center"; ctx.fillStyle = or;
  let t = 76; ctx.font = `600 ${t}px ${police}`; while (ctx.measureText(l.titre).width > w - 110 && t > 26) ctx.font = `600 ${(t -= 2)}px ${police}`;
  ctx.fillText(l.titre, w / 2 + 14, 138); ctx.font = `italic 400 29px ${police}`; ctx.globalAlpha = 0.8; ctx.fillText(l.sousTitre, w / 2 + 14, 186); ctx.globalAlpha = 1;
  motif(ctx, l, w / 2 + 14, 440, 158, or, clair(fond) ? "#fff3dc" : "#ffb765");
  return texture(c);
}
export function dos(l: Livre, epaisseur: number, police: string) {
  const h = 860, w = Math.max(64, Math.round((h * epaisseur) / 1.72)), [c, ctx] = toile(w, h), fond = reliure(l), or = clair(fond) ? "#2a1608" : "#f3ddb8";
  toileDeReliure(ctx, w, h, fond);
  const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "#0000004d"); g.addColorStop(0.3, "#ffffff1f"); g.addColorStop(0.6, "#ffffff00"); g.addColorStop(1, "#00000059"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = or; for (const y of [46, 56, h - 150, h - 58, h - 48]) ctx.fillRect(w * 0.12, y, w * 0.76, 3);
  ctx.save(); ctx.translate(w / 2, 84); ctx.rotate(Math.PI / 2); ctx.textAlign = "left"; ctx.textBaseline = "middle";
  let t = Math.min(w * 0.56, 66); ctx.font = `600 ${t}px ${police}`; while (ctx.measureText(l.titre).width > h - 280 && t > 18) ctx.font = `600 ${(t -= 2)}px ${police}`;
  ctx.fillText(l.titre, 0, 2); ctx.restore();
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  if (l.genre === "mois") { ctx.font = `500 ${Math.min(w * 0.4, 40)}px ${police}`; ctx.fillText(l.sousTitre.slice(2), w / 2, h - 104); }
  else motif(ctx, l, w / 2, h - 104, Math.min(w * 0.34, 38), or, or);
  return texture(c);
}
export const couleurReliure = reliure;
