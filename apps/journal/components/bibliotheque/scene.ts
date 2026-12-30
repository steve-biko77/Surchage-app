import * as THREE from "three";
import type { Livre } from "@/lib/domain/bibliotheque";
import { composer, couleurReliure, couverture, dos, imprimer, type Page } from "./papier";

export type EtatLecture = { mode: "etagere" | "main" | "lecture"; page: number; pages: number; gauche: string; droite: string };
export type Etagere = {
  ranger: (ordre: string[]) => void; eclairer: (allumes: Set<string> | null) => void; survoler: (id: string | null) => void;
  prendre: (id: string) => void; ouvrir: () => void; reposer: () => void; tourner: (sens: 1 | -1) => void; relier: (livres: Livre[]) => void; detruire: () => void;
};

const L = 1.22, H = 1.72, CARTON = 0.028, FEUILLE = L - 0.05, FH = H - 0.08, SEG = 26, RANG = 2.16;
const epaisseur = (l: Livre) => 0.17 + Math.min(0.3, Math.sqrt(l.signes) * 0.0032);
const doux = (t: number) => t * t * (3 - 2 * t);

type Tome = {
  livre: Livre; T: number; groupe: THREE.Group; plat: THREE.Group; gauche: THREE.Mesh; droite: THREE.Mesh; mats: THREE.MeshStandardMaterial[];
  pos: THREE.Vector3; rot: THREE.Euler; vise: THREE.Vector3; viseR: THREE.Euler; lum: number; retard: number; sortie: number; textures: THREE.Texture[];
};

export function creerEtagere(hote: HTMLElement, livres: Livre[], ordre: string[], police: string, sur: {
  survol: (id: string | null) => void; choix: (id: string | null) => void; lecture: (e: EtatLecture) => void; hauteur: (rapport: number) => void;
}): Etagere | null {
  let rendu: THREE.WebGLRenderer;
  try { rendu = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" }); } catch { return null; }
  rendu.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.15;
  hote.appendChild(rendu.domElement);
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  const jeter = new Set<{ dispose: () => void }>(), garde = <T extends { dispose: () => void }>(x: T) => { jeter.add(x); return x; };

  // ── Lumières : la lampe, un filet sous chaque planche, et presque rien d'autre ──
  const ambiance = new THREE.HemisphereLight(0xffe2bd, 0x1a0f08, 0.55); scene.add(ambiance);
  const cle = new THREE.DirectionalLight(0xffe6c6, 1.5); cle.position.set(-2.5, 5, 7); cle.castShadow = true;
  cle.shadow.mapSize.set(1536, 1536); cle.shadow.radius = 5; cle.shadow.bias = -0.0006; cle.shadow.normalBias = 0.02; scene.add(cle, cle.target);
  const liseuse = new THREE.DirectionalLight(0xfff0da, 0); liseuse.position.set(-1.6, 2.4, 9); scene.add(liseuse, liseuse.target);

  // ── Le meuble ──
  const [bc, bx] = (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 256; return [c, c.getContext("2d")!] as const; })();
  bx.fillStyle = "#3a2517"; bx.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 260; i++) { const y = Math.random() * 256, a = Math.random() * 6; bx.strokeStyle = i % 3 ? "#1a0e0730" : "#6b472b2b"; bx.lineWidth = 0.6 + Math.random() * 1.8; bx.beginPath(); for (let x = 0; x <= 1024; x += 32) bx.lineTo(x, y + Math.sin(x * 0.006 + a) * 5 + Math.sin(x * 0.021 + a) * 1.4); bx.stroke(); }
  const bt = garde(new THREE.CanvasTexture(bc)); bt.colorSpace = THREE.SRGBColorSpace; bt.wrapS = bt.wrapT = THREE.RepeatWrapping;
  const bois = garde(new THREE.MeshStandardMaterial({ map: bt, roughness: 0.62, color: 0xd9c0a6 })), fondM = garde(new THREE.MeshStandardMaterial({ map: bt, roughness: 0.95, color: 0x6e5540 }));
  const filet = garde(new THREE.MeshBasicMaterial({ color: 0xffdba6, toneMapped: false }));
  const cube = garde(new THREE.BoxGeometry(1, 1, 1)), meuble = new THREE.Group(); scene.add(meuble);
  let lampes: THREE.PointLight[] = [];
  const globeM = garde(new THREE.MeshBasicMaterial({ color: 0xffe3b8, toneMapped: false }));
  const globe = new THREE.Mesh(garde(new THREE.SphereGeometry(0.27, 32, 24)), globeM), pied = new THREE.Mesh(garde(new THREE.CylinderGeometry(0.15, 0.19, 0.07, 32)), garde(new THREE.MeshStandardMaterial({ color: 0x9a6a35, metalness: 0.8, roughness: 0.35 })));
  const feu = new THREE.PointLight(0xffb765, 5, 6, 1.6); const veilleuse = new THREE.Group(); veilleuse.add(globe, pied, feu); globe.position.y = 0.3; pied.position.y = 0.035; feu.position.set(0, 0.35, 0.42); scene.add(veilleuse);

  let LARGE = 8.8, rangs = 2, allume = 1, allumeV = 1;
  const batir = () => {
    for (const x of [...meuble.children]) meuble.remove(x);
    lampes.forEach((l) => l.dispose()); lampes = [];
    const planche = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const p = new THREE.Mesh(cube, m); p.scale.set(w, h, d); p.position.set(x, y, z); p.castShadow = p.receiveShadow = true; meuble.add(p); return p; };
    const haut = rangs * RANG;
    planche(LARGE + 0.24, haut + 0.1, 0.06, 0, haut / 2, -0.72, fondM);
    for (const s of [-1, 1]) planche(0.12, haut + 0.1, 1.5, s * (LARGE / 2 + 0.06), haut / 2 - 0.05, 0, bois);
    for (let i = 0; i <= rangs; i++) {
      planche(LARGE + 0.24, 0.1, 1.5, 0, i * RANG - 0.05, 0, bois);
      if (!i) continue;
      const f = planche(LARGE - 0.1, 0.018, 0.03, 0, i * RANG - 0.11, 0.6, filet); f.castShadow = f.receiveShadow = false;
      for (let k = 0, n = LARGE > 6 ? 3 : 1; k < n; k++) { const l = new THREE.PointLight(0xffc27c, 3.4, 4.4, 1.5); l.position.set(((k + 0.5) / n - 0.5) * LARGE, i * RANG - 0.3, 0.85); meuble.add(l); lampes.push(l); }
    }
    cle.target.position.set(0, haut / 2, 0);
    const c = cle.shadow.camera; c.left = -LARGE * 0.7; c.right = LARGE * 0.7; c.top = haut * 0.75; c.bottom = -haut * 0.75; c.far = 22; c.updateProjectionMatrix();
  };

  // ── Les livres ──
  const tomes = new Map<string, Tome>(), parMesh = new Map<THREE.Object3D, string>();
  const blocM = garde(new THREE.MeshStandardMaterial({ color: 0xe6d8bf, roughness: 0.95 }));
  const pageG = garde(new THREE.PlaneGeometry(FEUILLE, FH));
  function fabriquer(livre: Livre): Tome {
    const T = epaisseur(livre), groupe = new THREE.Group(), plat = new THREE.Group(), tex = couverture(livre, police), tDos = dos(livre, T, police);
    const mat = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.78, ...o });
    const uni = mat({ color: couleurReliure(livre) }), garde1 = mat({ color: 0xd8c4a4 }), mC = mat({ map: tex }), mD = mat({ map: tDos }), mP = blocM.clone();
    const boite = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[]) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.castShadow = x.receiveShadow = true; parMesh.set(x, livre.id); return x; };
    const arriere = boite(L, H, CARTON, [uni, uni, uni, uni, garde1, uni]); arriere.position.z = -T / 2 + CARTON / 2;
    const avant = boite(L, H, CARTON, [uni, uni, uni, uni, mC, garde1]); avant.position.set(L / 2, 0, -CARTON / 2); plat.position.set(-L / 2, 0, T / 2); plat.add(avant);
    const tranche = boite(CARTON, H, T, [uni, mD, uni, uni, uni, uni]); tranche.position.x = -L / 2 - CARTON / 2;
    const bloc = boite(L - 0.05, H - 0.07, T - CARTON * 2, mP); bloc.position.x = -0.02;
    const page = () => { const m = new THREE.Mesh(pageG, new THREE.MeshStandardMaterial({ roughness: 0.96 })); m.visible = false; m.receiveShadow = true; groupe.add(m); return m; };
    groupe.add(arriere, plat, tranche, bloc);
    const droite = page(), gauche = page();
    droite.position.set(-L / 2 + FEUILLE / 2, 0, T / 2 - CARTON + 0.003); gauche.position.set(-L / 2 - FEUILLE / 2, 0, T / 2 + CARTON + 0.006);
    scene.add(groupe);
    return { livre, T, groupe, plat, gauche, droite, mats: [uni, garde1, mC, mD, mP], pos: new THREE.Vector3(), rot: new THREE.Euler(), vise: new THREE.Vector3(), viseR: new THREE.Euler(), lum: 1, retard: 0, sortie: 0, textures: [tex, tDos] };
  }
  function defaire(t: Tome) {
    scene.remove(t.groupe); t.textures.forEach((x) => x.dispose()); t.mats.forEach((x) => x.dispose());
    t.groupe.traverse((o) => { if (o instanceof THREE.Mesh) { parMesh.delete(o); if (o.geometry !== pageG) o.geometry.dispose(); } });
    [t.gauche, t.droite].forEach((m) => (m.material as THREE.Material).dispose());
  }

  let suite = ordre, neuf = true;
  function placer() {
    const l = suite.map((id) => tomes.get(id)!).filter(Boolean), etroit = hote.clientWidth < 700;
    LARGE = etroit ? 4.5 : 8.8;
    const dosRanges = l.filter((t) => !t.livre.deFace), faces = l.filter((t) => t.livre.deFace), marge = 0.16;
    let x = -LARGE / 2 + marge, r = 0; const max = LARGE / 2 - marge, places: [Tome, number, number][] = [];
    for (const t of dosRanges) { if (x + t.T + 0.03 > max) { r++; x = -LARGE / 2 + marge; } places.push([t, x + t.T / 2 + CARTON / 2, r]); x += t.T + 0.034; }
    // La lampe occupe une vraie place, au bout du premier rang qui a du vide.
    const ou: { lampe: [number, number] | null } = { lampe: null }, PL = 0.75, PAS = L + 0.26;
    const poserLampe = () => { if (!ou.lampe && max - x > 0.45) ou.lampe = [max - 0.36, r]; };
    x += 0.34;
    for (const t of faces) {
      const reserve = !ou.lampe && LARGE > 6 ? PL : 0;
      if (x + PAS > max - reserve + 0.2) { poserLampe(); r++; x = -LARGE / 2 + marge + 0.14; }
      places.push([t, x + L / 2, r]); x += PAS;
    }
    poserLampe();
    const lampe = ou.lampe; veilleuse.visible = !!lampe;
    // Le vide se partage entre les livres de face : aucun rang ne penche d'un côté.
    for (let q = 0; q <= r; q++) {
      const f = places.filter((p) => p[2] === q && p[0].livre.deFace); if (!f.length) continue;
      const bout = lampe?.[1] === q ? lampe[0] - 0.4 : max, libre = Math.max(0, bout - (f[f.length - 1][1] + L / 2)), dosAvant = places.some((p) => p[2] === q && !p[0].livre.deFace);
      f.forEach((p, i) => { p[1] += dosAvant ? Math.min(0.5, libre / f.length) * (i + 1) * 0.8 : (libre / (f.length + 1)) * (i + 1); });
    }
    const avant = `${rangs}|${meuble.userData.l}`; rangs = Math.max(2, r + 1);
    if (avant !== `${rangs}|${LARGE}` || !meuble.children.length) { batir(); meuble.userData.l = LARGE; }
    if (lampe) veilleuse.position.set(lampe[0], (rangs - 1 - lampe[1]) * RANG, 0.1);
    places.forEach(([t, px, rang], i) => {
      const y = (rangs - 1 - rang) * RANG + H / 2;
      t.vise.set(px, y, t.livre.deFace ? -0.28 : -0.02); t.viseR.set(t.livre.deFace ? -0.1 : 0, t.livre.deFace ? 0 : Math.PI / 2, 0); t.retard = neuf ? 0 : i * 0.018;
      if (neuf || calme) { t.pos.copy(t.vise); t.rot.copy(t.viseR); }
    });
    neuf = false; cadrer(); reveiller();
  }

  // ── Le livre en main ──
  let mode: EtatLecture["mode"] = "etagere", pris: Tome | null = null, ouvert = 0, ouvertV = 0, pages: Page[] = [], page = 0, gros = false, ry = 0, rx = 0, elan = 0;
  const cache = new Map<string, THREE.CanvasTexture>();
  const tex = (i: number, cote: "g" | "d") => {
    const k = `${i}${cote}`; let t = cache.get(k);
    if (!t) { t = imprimer(pris!.livre, pages[i], police, gros, cote); cache.set(k, t); if (cache.size > 10) { const vieux = [...cache.keys()].find((x) => Math.abs(parseInt(x) - page) > 4); if (vieux) { cache.get(vieux)!.dispose(); cache.delete(vieux); } } }
    return t;
  };
  const viderCache = () => { cache.forEach((t) => t.dispose()); cache.clear(); };
  // Pages : 0 à droite (titre), puis 1|2, 3|4… `page` est toujours celle de droite, sauf à l'étroit.
  const planche = () => Math.ceil(page / 2), derniere = () => Math.ceil((pages.length - 1) / 2);
  const texteDe = (p?: Page) => !p ? "" : p.genre === "titre" ? `${pris!.livre.titre}, ${pris!.livre.sousTitre}` : p.genre === "vierge" ? "Rien d’écrit ici." : p.lignes.map((l) => l.t).join(" ");
  const annoncer = () => sur.lecture({ mode, page, pages: pages.length, gauche: mode === "lecture" && planche() ? texteDe(pages[planche() * 2 - 1]) : "", droite: mode === "lecture" ? texteDe(pages[planche() * 2]) : "" });
  const poserPages = (g: number, d: number) => {
    if (!pris) return;
    const mg = pris.gauche.material as THREE.MeshStandardMaterial, md = pris.droite.material as THREE.MeshStandardMaterial;
    md.map = tex(d, "d"); md.needsUpdate = true; pris.droite.visible = ouvertV > 0.02;
    pris.gauche.userData.voir = g > 0; if (g > 0) { mg.map = tex(g, "g"); mg.needsUpdate = true; }
  };

  // La feuille qui tourne : une vraie courbe, plus vive au coin que l'on tire.
  const fg = garde(new THREE.PlaneGeometry(FEUILLE, FH, SEG, 10)), recto = garde(new THREE.MeshStandardMaterial({ roughness: 0.96, side: THREE.FrontSide, emissive: 0xffffff, emissiveIntensity: 0.34 })), verso = garde(new THREE.MeshStandardMaterial({ roughness: 0.96, side: THREE.BackSide, emissive: 0xffffff, emissiveIntensity: 0.34 }));
  const feuille = new THREE.Group(), fr = new THREE.Mesh(fg, recto), fv = new THREE.Mesh(fg, verso); fr.castShadow = true; feuille.add(fr, fv); feuille.visible = false; scene.add(feuille);
  let tour: { p: number; v: number; vise: 0 | 1; vers: number; depuis: number; tenu: boolean } | null = null;
  const courber = (p: number) => {
    const a = fg.attributes.position as THREE.BufferAttribute, ds = FEUILLE / SEG, vie = Math.sin(Math.PI * p);
    for (let j = 0; j <= 10; j++) {
      const h = 1 - (j / 10) * 2, q = Math.max(0, Math.min(1, p + vie * 0.09 * -h)); let x = 0, z = 0;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, ang = Math.PI * q - vie * 1.25 * (u - 0.42) * (p < 0.5 ? 1 : 0.75);
        if (i) { x += Math.cos(ang) * ds; z += Math.sin(ang) * ds; }
        a.setXYZ(j * (SEG + 1) + i, x, (h * FH) / 2, Math.max(z, 0));
      }
    }
    a.needsUpdate = true; fg.computeVertexNormals();
  };
  function lancerTour(sens: 1 | -1, tenu: boolean) {
    if (!pris || tour) return false;
    const s = planche(), n = s + sens; if (n < 0 || n > derniere()) return false;
    const a = sens > 0 ? s : n, b = a + 1;
    recto.map = recto.emissiveMap = tex(a * 2, "d"); verso.map = verso.emissiveMap = tex(b * 2 - 1, "g"); if (verso.map) { verso.map.wrapS = THREE.RepeatWrapping; verso.map.repeat.x = -1; verso.map.offset.x = 1; } recto.needsUpdate = verso.needsUpdate = true;
    // Dessous : à gauche l'ancienne planche, à droite la suivante.
    poserPages(a * 2 - 1, b * 2);
    tour = { p: sens > 0 ? 0 : 1, v: 0, vise: sens > 0 ? 1 : 0, vers: n, depuis: s, tenu }; feuille.visible = true;
    // À l'étroit, le regard suit la feuille au lieu de l'attendre.
    if (etroit() && !tenu) page = sens > 0 ? n * 2 - 1 : n * 2;
    reveiller(); return true;
  }
  const finirTour = () => {
    if (!tour) return; const s = tour.vise === 1 ? Math.max(tour.vers, tour.depuis) : Math.min(tour.vers, tour.depuis), bouge = s !== tour.depuis, vers = tour.vers > tour.depuis;
    if (verso.map) { verso.map.repeat.x = 1; verso.map.offset.x = 0; }
    feuille.visible = false; tour = null; if (bouge) page = etroit() && vers ? s * 2 - 1 : s * 2; poserPages(s * 2 - 1, s * 2); annoncer();
  };
  const etroit = () => camera.aspect < 1;

  function cadrer() {
    const w = Math.max(1, hote.clientWidth), h = Math.max(1, hote.clientHeight);
    rendu.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    const haut = rangs * RANG, tan = Math.tan((camera.fov * Math.PI) / 360);
    vue.z = Math.max((haut + 0.45) / 2 / tan, (LARGE + 0.55) / 2 / tan / camera.aspect) + 0.75; vue.y = haut / 2;
    sur.hauteur((haut + 0.45) / (LARGE + 0.55));
  }
  const vue = { z: 14, y: 2.2 };

  // ── Gestes ──
  const rayon = new THREE.Raycaster(), souris = new THREE.Vector2(); let survole: string | null = null, tire: { x: number; y: number; x0: number; t: number; bouge: boolean } | null = null, mx = 0, my = 0;
  const viser = (e: PointerEvent) => { const r = rendu.domElement.getBoundingClientRect(); souris.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); rayon.setFromCamera(souris, camera); return rayon.intersectObjects([...parMesh.keys()], false)[0]; };
  const survoler = (id: string | null) => { if (id === survole) return; survole = id; rendu.domElement.style.cursor = id ? "pointer" : mode === "etagere" ? "default" : "grab"; sur.survol(id); reveiller(); };
  const bas = (e: PointerEvent) => { tire = { x: e.clientX, y: e.clientY, x0: e.clientX, t: performance.now(), bouge: false }; if (mode !== "etagere") rendu.domElement.setPointerCapture(e.pointerId); };
  const bouge = (e: PointerEvent) => {
    const r = rendu.domElement.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5;
    if (mode === "etagere") { if (e.pointerType === "mouse") { const c = viser(e); survoler(c ? parMesh.get(c.object)! : null); } reveiller(); return; }
    if (!tire) return;
    const dx = e.clientX - tire.x, total = e.clientX - tire.x0; if (Math.abs(total) > 6) tire.bouge = true;
    if (mode === "main") { ry += dx * 0.009; rx = Math.max(-0.5, Math.min(0.5, rx + (e.clientY - tire.y) * 0.005)); elan = dx * 0.009; }
    else if (tire.bouge) {
      if (!tour) { if (etroit() && glisserEtroit(total < 0 ? 1 : -1, true)) { tire = null; return; } lancerTour(total < 0 ? 1 : -1, true); }
      if (tour?.tenu) { const k = Math.min(1, Math.abs(total) / (r.width * (etroit() ? 0.8 : 0.45))); tour.p = tour.vers > tour.depuis ? (total < 0 ? k : 0) : (total > 0 ? 1 - k : 1); }
    }
    tire.x = e.clientX; tire.y = e.clientY; reveiller();
  };
  // À l'étroit on lit une page à la fois : on glisse d'abord vers la page voisine de la même planche.
  function glisserEtroit(sens: 1 | -1, _: boolean) {
    const surDroite = page % 2 === 0;
    if (sens > 0 && !surDroite && page + 1 < pages.length) { page++; annoncer(); reveiller(); return true; }
    if (sens < 0 && surDroite && page > 0) { page--; annoncer(); reveiller(); return true; }
    return false;
  }
  const leve = (e: PointerEvent) => {
    const t = tire; tire = null; if (!t) return;
    if (tour?.tenu) { const av = tour.vers > tour.depuis, vite = performance.now() - t.t < 260; tour.tenu = false; tour.vise = av ? (tour.p > 0.32 || vite ? 1 : 0) : (tour.p < 0.68 || vite ? 0 : 1); reveiller(); return; }
    if (t.bouge) return;
    const c = viser(e), id = c ? parMesh.get(c.object)! : null;
    if (mode === "etagere") { if (id) api.prendre(id); }
    else if (mode === "main") { if (id === pris?.livre.id) api.ouvrir(); else api.reposer(); }
    else api.tourner(souris.x > (etroit() ? 0 : 0) ? 1 : -1);
  };
  const el = rendu.domElement; el.style.touchAction = "pan-y"; el.style.display = "block";
  const sortir = () => { if (mode === "etagere") survoler(null); mx = my = 0; reveiller(); };
  el.addEventListener("pointerdown", bas); el.addEventListener("pointermove", bouge); el.addEventListener("pointerup", leve); el.addEventListener("pointercancel", () => { tire = null; if (tour?.tenu) tour.tenu = false; }); el.addEventListener("pointerleave", sortir);

  // ── Boucle : elle dort dès que plus rien ne bouge ──
  let image = 0, avant = 0, repos = 0, cx = 0, cy = 0, nuit = 1, allumes: Set<string> | null = null;
  const reveiller = () => { repos = 0; if (!image) { avant = performance.now(); image = requestAnimationFrame(boucle); } };
  const v = new THREE.Vector3(), vr = new THREE.Vector3();
  function boucle() {
    const m = performance.now(), dt = Math.min((m - avant) / 1000, 0.04); avant = m;
    let agite = 0; const k = (x: number) => (calme ? 1 : 1 - Math.exp(-dt * x)), vers = (a: number, b: number, x: number) => { const r = a + (b - a) * k(x); agite = Math.max(agite, Math.abs(b - r)); return Math.abs(b - r) < 1e-4 ? b : r; };
    cx = vers(cx, mode === "etagere" ? mx : 0, 3); cy = vers(cy, mode === "etagere" ? my : 0, 3);
    camera.position.set(cx * 1.5, vue.y - cy * 0.7, vue.z); camera.lookAt(cx * 0.35, vue.y, 0); camera.updateMatrixWorld();
    nuit = vers(nuit, mode === "etagere" ? 1 : 0.12, 4); allumeV = vers(allumeV, allume, 6);
    const eclair = nuit * (allumes ? 0.55 : 1);
    ambiance.intensity = 0.16 + 0.42 * eclair; cle.intensity = 1.5 * eclair * (0.25 + 0.75 * allumeV); lampes.forEach((l) => { l.intensity = 3.4 * eclair * allumeV; }); feu.intensity = 5.5 * nuit * allumeV;
    filet.color.setRGB(1, 0.78, 0.52).multiplyScalar(0.08 + 0.92 * nuit * allumeV); globeM.color.setRGB(1, 0.86, 0.66).multiplyScalar(0.12 + 0.95 * nuit * allumeV); liseuse.intensity = vers(liseuse.intensity, mode === "etagere" ? 0 : 2.5, 4);
    bois.color.setHex(0xd9c0a6).multiplyScalar(0.03 + 0.97 * nuit); fondM.color.setHex(0x6e5540).multiplyScalar(0.03 + 0.97 * nuit);
    ouvertV = vers(ouvertV, ouvert, 4.2);
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    for (const t of tomes.values()) {
      const main = t === pris; t.retard = Math.max(0, t.retard - dt); if (t.retard) agite = 1;
      const lum = main ? 1 : allumes ? (allumes.has(t.livre.id) ? 1.7 : 0.13) : 1; t.lum = vers(t.lum, lum * (main ? 1 : nuit * nuit), 6);
      t.mats.forEach((x, i) => { x.color.set(i === 1 ? 0xd8c4a4 : i === 4 ? 0xe6d8bf : i === 0 ? couleurReliure(t.livre) : 0xffffff).multiplyScalar(t.lum); });
      if (main && mode !== "etagere") {
        const portrait = camera.aspect < 1;
        // En main : devant la caméra. En lecture : de face, centré sur la planche (ou la page à l'étroit).
        const dMain = H / 2 / tan / (portrait ? 0.46 : 0.6), dLire = Math.max(H / 2 / tan / (portrait ? 0.8 : 0.82), ((portrait ? L : L * 2) / 2 / tan / camera.aspect) / (portrait ? 0.95 : 0.9));
        const d = dMain + (dLire - dMain) * doux(ouvertV), demi = d * tan;
        const xm = portrait ? 0 : -demi * camera.aspect * 0.34, xl = portrait ? (page % 2 === 0 || !planche() ? 0 : L) : L / 2;
        t.sortie = vers(t.sortie, xm + (xl - xm) * doux(ouvertV), 7);
        v.set(t.sortie, vue.y + (portrait ? demi * (0.26 * (1 - doux(ouvertV)) + 0.03) : demi * 0.05 * doux(ouvertV)), vue.z - d);
        if (mode === "main" && !tire) { ry += elan; elan *= Math.exp(-dt * 4); if (!calme && ouvertV < 0.01) { ry += Math.sin(m * 0.0007) * 0.0009; agite = 1; } } else if (mode === "lecture") { const tours = Math.round(ry / (Math.PI * 2)) * Math.PI * 2; ry = vers(ry, tours, 7); rx = vers(rx, 0, 7); }
        vr.set(rx, ry, 0);
      } else { v.copy(t.vise); if (survole === t.livre.id && mode === "etagere") { v.z += 0.3; } vr.set(t.viseR.x, t.viseR.y, 0); }
      if (!t.retard) {
        const x = k(main ? 6.5 : 5); const loin = t.pos.distanceTo(v); agite = Math.max(agite, loin);
        // En vol entre deux places, un livre passe devant les autres.
        const arc = !main && mode === "etagere" && Math.hypot(t.pos.x - v.x, t.pos.y - v.y) > 0.5 ? 0.9 : 0;
        t.pos.x += (v.x - t.pos.x) * x; t.pos.y += (v.y - t.pos.y) * x; t.pos.z += (v.z + arc - t.pos.z) * x;
        t.rot.x += (vr.x - t.rot.x) * x; t.rot.y += (vr.y - t.rot.y) * (main && mode === "main" && tire ? 1 : x);
      }
      t.groupe.position.copy(t.pos); t.groupe.rotation.copy(t.rot);
      const o = main ? ouvertV : 0; t.plat.rotation.y = -Math.PI * doux(o); t.droite.visible = main && o > 0.02; t.gauche.visible = main && o > 0.985 && !!t.gauche.userData.voir;
    }
    if (tour && pris) {
      if (!tour.tenu) { if (calme) tour.p = tour.vise; else { tour.v += ((tour.vise - tour.p) * 26 - tour.v * 8.5) * dt; tour.p += tour.v * dt; } agite = 1; if (Math.abs(tour.vise - tour.p) < 0.004 || (tour.vise ? tour.p > 1 : tour.p < 0)) { tour.p = tour.vise; finirTour(); } }
      if (tour) { courber(tour.p); feuille.position.set(-L / 2, 0, pris.T / 2 + 0.012 + CARTON * tour.p).applyEuler(pris.groupe.rotation).add(pris.pos); feuille.rotation.copy(pris.rot); }
    }
    rendu.render(scene, camera);
    repos = agite > 0.0008 ? 0 : repos + 1;
    if (repos > 12 || document.hidden || !visible) image = 0; else image = requestAnimationFrame(boucle);
  }
  let visible = true; const vueO = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) reveiller(); }); vueO.observe(hote);
  const revenir = () => { if (!document.hidden) reveiller(); }; document.addEventListener("visibilitychange", revenir);
  let largeurAvant = 0; const taille = new ResizeObserver(() => { const w = hote.clientWidth; if (mode === "etagere" && (w < 700) !== (largeurAvant < 700)) { largeurAvant = w; placer(); } else { largeurAvant = w; cadrer(); reveiller(); } }); taille.observe(hote);

  const api: Etagere = {
    ranger(o) { suite = o; placer(); },
    eclairer(a) { allumes = a; reveiller(); },
    survoler,
    relier(nouveaux) {
      const ids = new Set(nouveaux.map((l) => l.id));
      for (const [id, t] of tomes) if (!ids.has(id) && t !== pris) { defaire(t); tomes.delete(id); }
      for (const l of nouveaux) { const t = tomes.get(l.id); if (t && t.livre.signes === l.signes && t.livre.blocs.length === l.blocs.length && t.livre.couleur === l.couleur) { t.livre = l; continue; } if (t === pris && t) continue; const n = fabriquer(l); if (t) { n.pos.copy(t.pos); n.rot.copy(t.rot); defaire(t); } tomes.set(l.id, n); }
    },
    prendre(id) {
      const t = tomes.get(id); if (!t || mode !== "etagere") return;
      survoler(null); pris = t; t.sortie = t.pos.x; mode = "main"; ouvert = 0; page = 0; ry = -0.55; rx = 0.08; elan = 0; tire = null; el.style.cursor = "grab"; el.style.touchAction = "none"; gros = hote.clientWidth < 700; pages = composer(t.livre, police, gros); sur.choix(id); annoncer(); reveiller();
    },
    ouvrir() { if (!pris || mode !== "main") return; mode = "lecture"; ouvert = 1; page = 0; poserPages(-1, 0); annoncer(); reveiller(); },
    reposer() {
      if (!pris) return; if (tour) { tour.vise = 0; finirTour(); }
      const t = pris; if (mode === "lecture") { mode = "main"; ouvert = 0; page = 0; annoncer(); reveiller(); return; }
      mode = "etagere"; ouvert = 0; ouvertV = 0; t.plat.rotation.y = 0; ry = Math.atan2(Math.sin(t.rot.y), Math.cos(t.rot.y)); t.rot.y = ry; pris = null; viderCache(); el.style.cursor = "default"; el.style.touchAction = "pan-y"; sur.choix(null); annoncer(); reveiller();
    },
    tourner(sens) { if (mode !== "lecture" || tour) return; if (etroit() && glisserEtroit(sens, false)) return; lancerTour(sens, false); },
    detruire() {
      cancelAnimationFrame(image); image = -1; taille.disconnect(); vueO.disconnect(); document.removeEventListener("visibilitychange", revenir);
      viderCache(); tomes.forEach(defaire); jeter.forEach((x) => x.dispose()); rendu.dispose(); el.remove();
    },
  };
  // Toucher la lampe éteint ou rallume l'étagère.
  parMesh.set(globe, "lampe"); const prendre = api.prendre; api.prendre = (id) => { if (id === "lampe") { allume = allume > 0.5 ? 0.12 : 1; reveiller(); } else prendre(id); };
  api.relier(livres); largeurAvant = hote.clientWidth; placer();
  return api;
}
