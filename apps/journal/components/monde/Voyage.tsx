"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { subscribeLobbyFrame } from "../lobbyScroll";
import { faisceau, hauteur, NB_FAISCEAUX, passage, SOMMET, vallee, VALLEE } from "./terrain";

export type DonneesVoyage = { disciplines: { couleur: string; validee: boolean }[]; progression: number; missions: boolean[] };

const BRUIT = /* glsl */ `
uniform sampler2D uB;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ return texture2D(uB,p*.015625).g; }
float fb(vec2 p){ return texture2D(uB,p*.0625).r; }`;
/** L'air est le même partout : une nuit chaude qui bleuit au loin, avec une brume couchée dans les creux. */
const AIR = /* glsl */ `
uniform float uT,uAube; uniform vec3 uCam;
vec3 ciel(vec3 d){ float h=max(d.y,0.); vec3 c=mix(vec3(.0125,.0145,.021),vec3(.0022,.0024,.004),pow(h,.42));
  c+=vec3(.20,.066,.018)*exp(-h*11.)*(.03+uAube*.9)*(.55+.45*max(0.,-d.z)); return c; }
vec3 air(vec3 c,vec3 p){ vec3 v=p-uCam; float d=length(v); vec3 dir=v/d;
  float brume=1.-exp(-d*.0055-pow(d*.0056,2.)); float bas=exp(-max(p.y+1.,0.)*.34)*(.35+.65*n2(p.xz*.05+vec2(uT*.03,uT*.05)));
  brume=clamp(brume+bas*(1.-exp(-d*.02))*.42,0.,1.); return mix(c,ciel(vec3(dir.x,max(dir.y,.02),dir.z))*1.05+vec3(.0025,.003,.0045),brume); }`;
/** Lumière que les faisceaux jettent autour d'eux, calculée au point près à partir de leur vraie trajectoire. */
const ECLAIRAGE = /* glsl */ `${VALLEE}
uniform vec3 uC[${NB_FAISCEAUX}]; uniform float uV[${NB_FAISCEAUX}];
vec3 lueur(vec3 p,float pres,float loin,float part){ if(p.z>6.||p.z<-300.) return vec3(0.); vec3 s=vec3(0.); for(int i=0;i<${NB_FAISCEAUX};i++){ float x=p.x-faisceau(i,p.z),flux=.75+.25*sin(p.z*.55+uT*(1.6+float(i)*.17)+float(i)*2.);
  s+=uC[i]*uV[i]*flux*(exp(-x*x/(pres*pres))+part*exp(-x*x/(loin*loin))); } s/=1.+max(s.r,max(s.g,s.b))*.45; return mix(s,vec3(dot(s,vec3(.3,.5,.2)))*vec3(1.15,.95,.75),.38)*smoothstep(6.,-6.,p.z)*smoothstep(-300.,-215.,p.z); }`;

/** Le grain du monde, calculé une fois puis lu dans une image : une puce graphique modeste n'a plus à le refaire à chaque point. */
function grain(): THREE.DataTexture {
  const N = 512, h = (x: number, y: number, k: number) => { let n = (x * 374761393 + y * 668265263 + k * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const v = (x: number, y: number, p: number, k: number) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b), x0 = X % p, x1 = (X + 1) % p, y0 = Y % p, y1 = (Y + 1) % p; return (h(x0, y0, k) * (1 - u) + h(x1, y0, k) * u) * (1 - w) + (h(x0, y1, k) * (1 - u) + h(x1, y1, k) * u) * w; };
  const d = new Uint16Array(N * N * 2);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N; let s = 0; for (let o = 0, a = 0.5, p = 16; o < 4; o++, a *= 0.5, p *= 2) s += a * v(x * p, y * p, p, o); d[(j * N + i) * 2] = THREE.DataUtils.toHalfFloat(s); d[(j * N + i) * 2 + 1] = THREE.DataUtils.toHalfFloat(v(x * 64, y * 64, 64, 9)); }
  const t = new THREE.DataTexture(d, N, N, THREE.RGFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/**
 * Pendant qu'un chapitre s'écrit, le paysage se dépose lui aussi, de bas en
 * haut : une nappe de lumière monte, laisse derrière elle ses courbes de
 * niveau encore chaudes, et tout ce qui est au-dessus attend dans l'ombre.
 */
const DEPOT = /* glsl */ `
uniform float uFront,uMoment;
vec3 depot(vec3 c,float y,float d,float grain){ if(uMoment<.002) return c;
  float f=y-uFront+(grain-.5)*.7,pose=1.-smoothstep(-.1,.5,f),age=max(0.,-f),q=y/.62,w=fwidth(q),trait=(1.-smoothstep(.4,1.7,abs(fract(q)-.5)/max(w,.0001)))*(1.-smoothstep(.22,.55,w));
  c*=mix(1.,mix(.20,1.,pose),uMoment); float loin=exp(-d*.0075)*mix(.22,1.,smoothstep(5.,30.,d));
  return c+(vec3(1.,.47,.14)*trait*exp(-age*.20)*pose*.75+vec3(1.,.62,.27)*exp(-abs(f)*3.2)*1.15+vec3(1.,.93,.80)*exp(-abs(f)*13.)*1.3)*uMoment*loin; }`;

/** Un sapin de nuit, dessiné branche par branche : trois individus différents sur la même planche. */
function planterSapins(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 1536; c.height = 1024; const x = c.getContext("2d")!; let g = 5; const r = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  for (let a = 0; a < 3; a++) {
    const cx = 256 + a * 512, haut = 26 + a * 14, bas = 1002, large = 176 + a * 22;
    x.strokeStyle = "#8c8c8c"; x.lineWidth = 9; x.beginPath(); x.moveTo(cx, haut); x.lineTo(cx + (r() - 0.5) * 10, bas); x.stroke();
    for (let y = haut + 8; y < bas - 34; y += 5 + ((y - haut) / 900) * 6) {
      const t = (y - haut) / (bas - haut), L = large * Math.pow(t, 0.86) * (0.62 + r() * 0.5);
      for (const s of [-1, 1]) {
        if (r() < 0.1) continue; const l = L * (0.75 + r() * 0.35), ch = l * (0.24 + r() * 0.2), n = Math.max(4, Math.round(l / 6));
        x.lineCap = "round";
        for (let k = 0; k < n; k++) {
          const u = k / n, px = cx + s * l * u, py = y + ch * u * u + (r() - 0.5) * 5, clair = 88 + Math.round(120 * u * (0.5 + r() * 0.5));
          x.strokeStyle = `rgb(${clair},${clair},${clair})`; x.lineWidth = 2.4 + (1 - u) * 3; const aig = (10 + r() * 17) * (1 - u * 0.45);
          x.beginPath(); x.moveTo(px - s * 7, py - 2); x.lineTo(px + s * 5, py + 1); x.stroke();
          x.lineWidth = 1.7; x.beginPath(); x.moveTo(px, py); x.lineTo(px + s * aig * 0.55, py + aig * 0.75); x.moveTo(px, py); x.lineTo(px - s * aig * 0.2, py + aig * 0.8); x.stroke();
        }
      }
    }
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

/** Où se tient la caméra, station par station. Entre deux, elle vole ; le relief la repousse si besoin. */
const ETAPES: { s: number; p: [number, number, number]; v: [number, number, number] }[] = [
  { s: 0, p: [-4, 64, 46], v: [2, 40, -20] },
  { s: 0.55, p: [-8, 30, 30], v: [6, 14, -40] },
  { s: 1, p: [-9, 6.5, 10], v: [7, 12.5, -52] },
  { s: 1.35, p: [-7, 6, -8], v: [10, 13, -54] },
  { s: 1.65, p: [vallee(-46), 11, -46], v: [vallee(-88), 4.5, -88] },
  { s: 2, p: [vallee(-80) - 0.6, 3.1, -80], v: [vallee(-104) - 0.5, 3.9, -108] },
  { s: 2.35, p: [vallee(-98), 2.9, -98], v: [vallee(-122), 3.6, -124] },
  { s: 2.7, p: [vallee(-138), 6.5, -138], v: [-2, 1.5, -190] },
  { s: 3, p: [-3.4, 3.2, -162], v: [0, 3.6, -232] },
  { s: 3.4, p: [-3, 2.6, -171], v: [0, 5, -244] },
  { s: 4, p: [-2, 8, -182], v: [-1, 9, -262] },
];

/**
 * Le monde derrière le lobby. En descendant la page, la caméra suit les huit
 * faisceaux partis du cristal : la montagne de la quête, la forêt des
 * compétences, le lac des missions. Ce qu'on y voit vient des données : le
 * sentier est éclairé jusqu'à l'avancement, chaque mission est une lanterne.
 */
export default function Voyage({ disciplines, progression, missions }: DonneesVoyage) {
  const hote = useRef<HTMLDivElement>(null), donnees = useRef({ disciplines, progression, missions });
  useEffect(() => { donnees.current = { disciplines, progression, missions }; });
  const nbMissions = Math.min(14, missions.length);

  useEffect(() => {
    const el = hote.current, monde = el?.closest<HTMLElement>(".journey-world"); if (!el || !monde) return;
    let rendu: THREE.WebGLRenderer;
    try { rendu = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }); } catch { return; }
    const petit = window.innerWidth < 760, calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rendu.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, petit ? 1.2 : 1)); el.appendChild(rendu.domElement);
    const voileEl = document.createElement("div"); voileEl.className = "voyage-voile"; el.appendChild(voileEl);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, 0.2, 520);
    const jeter = new Set<{ dispose: () => void }>(), garde = <T extends { dispose: () => void }>(x: T) => { jeter.add(x); return x; };
    const tons = Array.from({ length: NB_FAISCEAUX }, () => new THREE.Color("#ff9a45")), force = new Float32Array(NB_FAISCEAUX).fill(0.3);
    const U = { uT: { value: 0 }, uAube: { value: 0 }, uCam: { value: camera.position }, uC: { value: tons }, uV: { value: force }, uPx: { value: 1 }, uProg: { value: 0 }, uFront: { value: -9 }, uMoment: { value: 0 }, uOnde: { value: -1 }, uB: { value: garde(grain()) }, uVue: { value: new THREE.Vector2(1, 1) } };
    const FIN = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";

    // ── Ciel ──
    const ciel = new THREE.Mesh(garde(new THREE.SphereGeometry(400, 32, 20)), garde(new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vD; ${BRUIT}${AIR} void main(){ vec3 d=normalize(vD),c=ciel(d); vec2 g=vec2(atan(d.x,-d.z)*150.,d.y*170.); float e=h2(floor(g)); vec2 f=fract(g)-.5;
        c+=vec3(.75,.80,.95)*step(.9915,e)*smoothstep(.34,.0,length(f))*(e-.9915)*85.*smoothstep(.05,.45,d.y)*(.75+.25*sin(uT*1.3+e*900.));
        float v=fb(vec2(d.x*3.+d.y*1.4,d.y*5.-d.x*2.)); c+=vec3(.012,.012,.016)*smoothstep(.45,.8,v)*smoothstep(.05,.5,d.y); c+=(h2(gl_FragCoord.xy)-.5)*.004; gl_FragColor=vec4(c,1.);${FIN}}` })));
    ciel.renderOrder = 1; scene.add(ciel);

    // ── Terre ──
    const NX = petit ? 130 : 230, NZ = petit ? 230 : 420, sol = garde(new THREE.PlaneGeometry(210, 350, NX, NZ)); sol.rotateX(-Math.PI / 2); sol.translate(0, 0, -135);
    { const a = sol.attributes.position as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) a.setY(i, hauteur(a.getX(i), a.getZ(i))); sol.computeVertexNormals(); }
    const terre = new THREE.Mesh(sol, garde(new THREE.ShaderMaterial({ uniforms: U,
      vertexShader: `varying vec3 vP,vN,vLu; uniform float uT; ${ECLAIRAGE} void main(){ vP=position; vN=normal; vLu=lueur(position,2.3,7.5,.16); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uProg; varying vec3 vP,vN,vLu; ${BRUIT}${AIR}${DEPOT}
      void main(){ float d=length(vP-uCam); vec2 q=vP.xz; float grain=1.-smoothstep(18.,75.,d);
        // Relief fin : le bruit creuse la roche au-delà du maillage.
        float e=.09,a0=fb(q*1.7+vP.y*.9),a=a0*.62+fb(q.yx*.37+3.1)*.38,bx=0.,bz=0.; if(grain>.02){ bx=fb((q+vec2(e,0.))*1.7+vP.y*.9)-a0; bz=fb((q+vec2(0.,e))*1.7+vP.y*.9)-a0; } vec3 N=normalize(vN+vec3(-bx,0.,-bz)*7.*grain);
        float plat=smoothstep(.55,.86,N.y+(a-.5)*.35),neige=smoothstep(8.,15.,vP.y+a*5.)*plat,foret=smoothstep(-60.,-92.,vP.z);
        vec3 roche=mix(vec3(.060,.054,.050),vec3(.155,.142,.130),a)*(.7+.6*n2(vec2(vP.y*3.2+a*4.,q.x*.3))),herbe=mix(vec3(.030,.034,.024),vec3(.075,.078,.052),fb(q*3.1)),blanc=vec3(.62,.66,.74)*(.82+a*.3);
        vec3 m=mix(roche,mix(roche*.8,herbe,foret),plat*.85); m=mix(m,blanc,neige);
        // Une lune basse et froide pour les formes ; toute la chaleur vient des faisceaux.
        vec3 L=normalize(vec3(-.62,.46,.34)); float lune=max(dot(N,L),0.); vec3 c=m*(vec3(.20,.245,.34)*lune*1.9+vec3(.022,.024,.032)*(.5+.5*N.y));
        float h=vP.y; vec3 l=vLu*1.15; c+=(m+.02)*l*(.45+.55*N.y);
        float ds=length(vP-vec3(${SOMMET.x}.,23.,${SOMMET.z}.)); c+=m*vec3(1.,.55,.22)*exp(-ds*ds*.028)*(.5+uProg*2.4);
        gl_FragColor=vec4(depot(air(c,vP),vP.y,d,a),1.);${FIN}}` }))); terre.frustumCulled = false; terre.renderOrder = -1; scene.add(terre);

    // ── Forêt ──
    const NB = petit ? 420 : 1150, sapins = garde(planterSapins()), arbre = garde(new THREE.PlaneGeometry(1, 1)); arbre.translate(0, 0.5, 0);
    const instances = garde(new THREE.InstancedBufferGeometry()); instances.index = arbre.index; instances.setAttribute("position", arbre.attributes.position); instances.setAttribute("uv", arbre.attributes.uv);
    { const p: number[] = [], k: number[] = []; let g = 91; const r = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
      for (let n = 0, essais = 0; n < NB && essais < NB * 12; essais++) {
        const lac = r() < 0.16, haut = !lac && r() < 0.17, z = lac ? -150 - r() * 95 : haut ? -8 - r() * 60 : -72 - r() * 76, cote = r() < 0.5 ? -1 : 1, ecart = lac ? 26 + r() * 34 : haut ? 11 + r() * 30 : 5 + Math.pow(r(), 1.5) * 40, x = (lac ? 0 : vallee(z)) + cote * ecart, y = hauteur(x, z);
        if (y < 0.35 || y > 9.5 || Math.abs(hauteur(x + 1.2, z) - y) > 1.7) continue;
        p.push(x, y - 0.15, z); k.push((5 + r() * 6.5) * (haut ? 0.62 : 1) * (1 - Math.max(0, y - 5) * 0.07), Math.floor(r() * 3) + (r() < 0.5 ? 0 : 0.5), r()); n++;
      }
      const ordre = Array.from({ length: p.length / 3 }, (_, i) => i).sort((a, b) => p[b * 3 + 2] - p[a * 3 + 2]), tri = (t: number[]) => ordre.flatMap((i) => t.slice(i * 3, i * 3 + 3));
      instances.setAttribute("pied", new THREE.InstancedBufferAttribute(new Float32Array(tri(p)), 3)); instances.setAttribute("genre", new THREE.InstancedBufferAttribute(new Float32Array(tri(k)), 3)); instances.instanceCount = p.length / 3; }
    const foret = new THREE.Mesh(instances, garde(new THREE.ShaderMaterial({ uniforms: { ...U, tS: { value: sapins } }, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 pied,genre; varying vec2 vU; varying vec3 vP,vB,vL,vM; varying float vG; uniform float uT; uniform vec3 uCam; ${ECLAIRAGE}
        void main(){ vec3 v=uCam-pied; vec2 d=normalize(v.xz+1e-4); vec3 dr=vec3(d.y,0.,-d.x); float H=genre.x,souffle=sin(uT*.8+pied.x*.7+pied.z*.4)*.035*position.y*position.y*H; vec3 p=pied+dr*(position.x*H*.5+souffle)+vec3(0.,position.y*H,0.);
          float a=floor(genre.y),f=fract(genre.y)>.2?1.-uv.x:uv.x; vU=vec2((a+f)/3.,uv.y); vP=p; vB=pied; vG=genre.z; vL=lueur(vec3(p.x,0.,pied.z),5.2,9.,.0); vM=lueur(pied,9.,9.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform sampler2D tS; varying vec2 vU; varying vec3 vP,vB,vL,vM; varying float vG; ${BRUIT}${AIR}${DEPOT}
        void main(){ vec4 t=texture2D(tS,vU); if(t.a<.32) discard; float y=vP.y-vB.y,lu=t.r;
          vec3 m=mix(vec3(.030,.040,.028),vec3(.055,.060,.036),vG)*(.4+lu*1.5); vec3 c=m*(vec3(.19,.24,.34)*(.18+smoothstep(.2,1.,vU.y)*.75)*lu);
          // Éclairé d'en bas par ce qui court au sol, côté faisceaux surtout.
          vec3 l=vL*exp(-y*.42)+vM*.13*exp(-y*.18); c+=(m*2.3+.012)*l*lu*1.9;
          gl_FragColor=vec4(depot(air(c,vP),vP.y,length(vP-uCam),lu),1.);${FIN}}` }))); foret.frustumCulled = false; foret.renderOrder = -2; scene.add(foret);

    // ── Faisceaux : rubans tournés vers l'œil, jamais plus fins qu'un pixel ──
    const chemins: THREE.Vector3[][] = [];
    for (let i = 0; i < NB_FAISCEAUX; i++) {
      const pts: THREE.Vector3[] = [], cx = faisceau(i, -8), k = i - 3.5;
      // Ils arrivent du cristal, tombent du ciel en gerbe et prennent la vallée.
      for (let j = 0; j <= 46; j++) { const u = j / 46, w = 1 - u; pts.push(new THREE.Vector3(cx * u + (k * 5.2 + Math.sin(i * 2.1) * 3) * w * (0.25 + u * 1.6), hauteur(cx, -8) + 0.2 + 74 * Math.pow(w, 1.75), 16 - 24 * u - 22 * w * w + Math.sin(u * 5 + i) * 1.5 * w)); }
      for (let z = -8.6; z > -276; z -= 0.75) { const x = faisceau(i, z), eau = passage(-150, -160, z); pts.push(new THREE.Vector3(x * (1 + eau * passage(-160, -260, z) * 1.6), Math.max(hauteur(x, z) + 0.13, 0.12 * eau + 0.05) + Math.sin(z * 0.7 + i * 1.7) * 0.05, z)); }
      chemins.push(pts);
    }
    // Le sentier qui grimpe au sommet de la quête.
    const sentier: THREE.Vector3[] = []; for (let j = 0; j <= 260; j++) { const u = j / 260, a = 2.75 - u * 7.4, ray = 25 * Math.pow(1 - u, 0.92) + 0.05, x = SOMMET.x + Math.cos(a) * ray, z = SOMMET.z + (Math.sin(a) * ray) / 1.05; sentier.push(new THREE.Vector3(x, hauteur(x, z) + 0.28, z)); }
    chemins.push(sentier);
    const ruban = garde(new THREE.BufferGeometry());
    { const P: number[] = [], D: number[] = [], A: number[] = [], I: number[] = []; let n = 0;
      chemins.forEach((pts, i) => { let s = 0; pts.forEach((p, j) => { const q = pts[Math.min(j + 1, pts.length - 1)], o = pts[Math.max(j - 1, 0)], d = q.clone().sub(o).normalize(); if (j) s += p.distanceTo(o); for (const c of [-1, 1]) { P.push(p.x, p.y, p.z); D.push(d.x, d.y, d.z); A.push(c, i, i === NB_FAISCEAUX ? j / (pts.length - 1) : s); } if (j) I.push(n - 2, n - 1, n, n, n - 1, n + 1); n += 2; }); });
      ruban.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); ruban.setAttribute("dir", new THREE.Float32BufferAttribute(D, 3)); ruban.setAttribute("a", new THREE.Float32BufferAttribute(A, 3)); ruban.setIndex(I); }
    const rubans = new THREE.Mesh(ruban, garde(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 dir,a; uniform vec2 uVue; uniform vec3 uCam; varying vec3 vA,vP; varying float vL; void main(){ vec3 v=uCam-position; float d=length(v); vec3 n=normalize(cross(dir,v)); float w=min(a.y>7.5?.42:.62,d*.034),mini=d*1.9/uVue.y; vL=max(w,mini*3.); vec3 p=position+n*a.x*vL; vL=mini/vL; vA=a; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform vec3 uC[${NB_FAISCEAUX}]; uniform float uV[${NB_FAISCEAUX}],uProg; varying vec3 vA,vP; varying float vL; ${BRUIT}${AIR}
        void main(){ float x=abs(vA.x); float coeur=max(.045,vL*.42),l=exp(-x*x/(coeur*coeur)),h=exp(-x*5.)*.26+exp(-x*2.2)*.05; h*=1.-smoothstep(.75,1.,x);
          float d=length(vP-uCam),voile=vA.y>7.5?exp(-d*.0062):exp(-d*mix(.007,.019,smoothstep(-50.,-90.,vP.z))); vec3 c; float f;
          if(vA.y>7.5){ float p=vA.z,fait=1.-smoothstep(uProg-.004,uProg+.004,p); f=fait*(.8+.35*sin(p*90.-uT*3.))+.07; c=mix(vec3(.55,.42,.30),vec3(1.,.66,.32),fait); f+=exp(-abs(p-uProg)*160.)*2.6*step(.002,uProg); }
          else { int i=int(vA.y+.5); float o=fract(vA.z*.028-uT*(.16+vA.y*.012)+vA.y*.37); f=uV[i]*(.62+2.1*smoothstep(.72,1.,o)*smoothstep(1.,.985,o)); c=uC[i]; f*=smoothstep(-268.,-186.,vP.z); }
          gl_FragColor=vec4((mix(c,vec3(1.,.95,.86),.55)*l*1.1+c*h)*f*voile*smoothstep(1.5,9.,d),1.);${FIN}}` }))); rubans.frustumCulled = false; rubans.renderOrder = 5; scene.add(rubans);

    // ── Points de lumière : la balise du sommet, les lucioles, les lanternes ──
    type Point = { x: number; y: number; z: number; t: number; genre: number }; const points: Point[] = [{ x: SOMMET.x, y: hauteur(SOMMET.x, SOMMET.z) + 1.7, z: SOMMET.z, t: 5.5, genre: 0 }];
    { let g = 7; const r = () => { g = (g * 16807) % 2147483647; return g / 2147483647; }; for (let i = 0; i < (petit ? 60 : 150); i++) { const z = -76 - r() * 78, x = vallee(z) + (r() - 0.5) * 26; points.push({ x, y: Math.max(0.4, hauteur(x, z)) + 0.4 + r() * 3.4, z, t: 0.16 + r() * 0.16, genre: 1 + r() * 0.9 }); } }
    const lanternes = Array.from({ length: nbMissions }, (_, i) => { const u = nbMissions > 1 ? i / (nbMissions - 1) : 0.5, z = -181 - ((i * 7) % 5) * 7.5 - (i % 2) * 3; return { x: (u - 0.5) * (petit ? 15 : 34) * Math.min(1, 0.18 + nbMissions * 0.13) * (0.8 + (-z - 180) * 0.012) + Math.sin(i * 5.1) * 1.4 - 1, z, phase: i * 1.9 }; });
    lanternes.forEach((l) => points.push({ x: l.x, y: 0.75, z: l.z, t: 4.2, genre: 3 }));
    const pg = garde(new THREE.BufferGeometry()); pg.setAttribute("position", new THREE.Float32BufferAttribute(points.flatMap((p) => [p.x, p.y, p.z]), 3)); pg.setAttribute("t", new THREE.Float32BufferAttribute(points.map((p) => p.t), 1)); pg.setAttribute("genre", new THREE.Float32BufferAttribute(points.map((p) => p.genre), 1));
    const allume = new THREE.Float32BufferAttribute(points.map(() => 0), 1); pg.setAttribute("allume", allume);
    const eclats = new THREE.Points(pg, garde(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float t,genre,allume; uniform float uT,uPx,uProg,uFront,uMoment; uniform vec3 uCam; varying float vF,vG; void main(){ vG=genre; vec3 p=position; float f=1.; if(genre<.5) f=.35+uProg*1.5+uMoment*3.*smoothstep(20.,27.,uFront); else if(genre<2.5){ float k=genre*40.; p+=vec3(sin(uT*.5+k),sin(uT*.7+k*2.),cos(uT*.4+k))*.8; f=pow(.5+.5*sin(uT*1.4+k*3.),4.)*1.4; float pris=uMoment*(1.-smoothstep(0.,1.5,p.y-uFront)); p.y+=pris*(1.2+genre*2.); f=mix(f,1.9,pris); } else { p.y+=sin(uT*.8+p.x)*.05+uMoment*.9*smoothstep(4.,20.,uFront); f=.03+uMoment*.35*smoothstep(4.,20.,uFront)+allume*(.99+.08*sin(uT*7.+p.x*3.)); }
        vec4 m=viewMatrix*vec4(p,1.); vF=f*exp(-length(p-uCam)*.006); gl_PointSize=t*uPx/-m.z; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying float vF,vG; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=exp(-d*d*9.)*.75+exp(-d*d*90.)*1.2; g*=1.-smoothstep(.8,1.,d); if(vG>2.5) g*=1.-smoothstep(.44,.655,gl_PointCoord.y); gl_FragColor=vec4(mix(vec3(1.,.50,.18),vec3(1.,.86,.62),exp(-d*d*26.))*g*vF,1.);${FIN}}` }))); eclats.frustumCulled = false; eclats.renderOrder = 6; scene.add(eclats);
    // Lanternes de papier : un corps translucide, plus lumineux vers la flamme.
    const papierG = garde(new THREE.CylinderGeometry(0.4, 0.31, 1.0, 6, 6, true)); papierG.translate(0, 0.5, 0);
    const papierM = garde(new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: `attribute float feu; varying float vF; varying vec3 vL,vP; void main(){ vL=position; vF=feu; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying float vF; varying vec3 vL,vP; ${BRUIT}${AIR} void main(){ float y=(vL.y-.07)/.86,pli=.86+.14*n2(vL.xy*26.),arete=smoothstep(.0,.09,abs(fract(atan(vL.x,vL.z)*.9549+.5)-.5)); float flamme=exp(-pow((y-.28)*2.3,2.));
        vec3 c=vec3(.075,.062,.052)*pli*(.6+.4*arete)+vec3(.10,.034,.010)*flamme+vec3(1.,.44,.13)*(flamme*1.5+.22)*pli*arete*vF*(.93+.07*sin(uT*7.+vP.x*3.))+vec3(1.,.8,.5)*pow(flamme,6.)*vF*.8; gl_FragColor=vec4(air(c,vP),1.);${FIN}}` }));
    const papier = new THREE.InstancedMesh(papierG, papierM, Math.max(1, nbMissions)), feux = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, nbMissions)), 1); papierG.setAttribute("feu", feux); papier.count = nbMissions; papier.frustumCulled = false; scene.add(papier);

    // ── Le lac : un vrai miroir, froissé par le vent ──
    const lac = new Reflector(garde(new THREE.PlaneGeometry(200, 170, 1, 1)), { textureWidth: petit ? 320 : 640, textureHeight: petit ? 440 : 380, clipBias: 0.02, multisample: 0,
      shader: { name: "Lac", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ...U },
        vertexShader: `uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vP; void main(){ vR=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `uniform sampler2D tDiffuse; uniform float uOnde,uMoment; varying vec4 vR; varying vec3 vP; ${BRUIT}${AIR}
          void main(){ vec3 v=uCam-vP; float d=length(v),fin=1.-smoothstep(10.,120.,d); vec2 q=vP.xz; vec2 o=vec2(n2(q*vec2(.8,1.9)+vec2(0.,uT*.55))-.5,n2(q*vec2(1.1,2.6)+vec2(7.,-uT*.6))-.5)*(.35+.65*fin)+vec2(n2(q*4.+uT)-.5,n2(q*5.-uT)-.5)*.16*fin;
            float rr=length((vP.xz-vec2(-2.5,-178.))*vec2(1.,.8))-uOnde+(n2(q*.6)-.5)*.8,rides=uMoment*step(0.,uOnde)*(1.-smoothstep(0.,1.2,rr))*exp(min(rr,0.)*.13); o+=vec2(0.,sin(rr*2.6)*rides*.55);
            vec2 r=vR.xy/vR.w; vec3 c=vec3(0.); for(int i=0;i<4;i++){ float k=float(i); c+=texture2D(tDiffuse,r+o*vec2(.018,.050)+vec2(0.,(k-1.5)*.0035)).rgb; } c*=.25;
            float fr=.10+.90*pow(1.-clamp(normalize(v).y,0.,1.),4.); c=c*fr*.92+vec3(.0035,.0045,.0065); c+=(vec3(1.,.52,.18)*pow(max(sin(rr*2.6),0.),5.)*rides*.34+vec3(1.,.80,.52)*exp(-abs(rr)*2.4)*rides*.8)*exp(-d*.012); gl_FragColor=vec4(air(c,vP),1.);${FIN}}` } });
    const matLac = lac.material as THREE.ShaderMaterial; for (const n of Object.keys(U) as (keyof typeof U)[]) matLac.uniforms[n] = U[n];
    lac.rotation.x = -Math.PI / 2; lac.position.set(0, 0, -232); scene.add(lac);

    // ── Voyage ──
    const zones = [...monde.querySelectorAll<HTMLElement>(".journey-stop")], pied = monde.querySelector<HTMLElement>(".journey-footer"), hero = monde.querySelector<HTMLElement>(".journey-hero");
    const reperes = () => { const vh = window.innerHeight, y = window.scrollY, haut = (e: Element) => e.getBoundingClientRect().top + y, r: [number, number][] = [[(hero ? haut(hero) + hero.offsetHeight : vh) - vh * 0.9, 0]];
      zones.forEach((z, i) => { const t = haut(z), b = t + z.offsetHeight; const ancre = z.querySelector("[data-journey-pin]"), texte = ancre ? haut(ancre) : t + vh * 0.9;
        // Le voyage s'arrête quand le titre entre à l'écran, et ne repart qu'une fois le chapitre lu.
        r.push([t - vh * 0.12, i + 1], [Math.max(t + vh * 0.05, texte - vh * 0.72), i + 1.32], [Math.max(t + vh * 0.5, b - vh * 0.85), i + 1.35]); }); if (pied) r.push([haut(pied) + pied.offsetHeight - vh, 4]); return r; };
    let marques = reperes(); const recompter = () => { marques = reperes(); cadrer(); };
    const ou = (y: number) => { if (y <= marques[0][0]) return 0; for (let i = 1; i < marques.length; i++) if (y <= marques[i][0]) { const [a, s] = marques[i - 1], [b, t] = marques[i]; return s + (t - s) * ((y - a) / Math.max(1, b - a)); } return 4; };
    const pos = new THREE.CatmullRomCurve3(ETAPES.map((e) => new THREE.Vector3(...e.p)), false, "centripetal"), vue = new THREE.CatmullRomCurve3(ETAPES.map((e) => new THREE.Vector3(...e.v)), false, "centripetal");
    const param = (s: number) => { for (let i = 1; i < ETAPES.length; i++) if (s <= ETAPES[i].s) return (i - 1 + (s - ETAPES[i - 1].s) / (ETAPES[i].s - ETAPES[i - 1].s)) / (ETAPES.length - 1); return 1; };
    function cadrer() { const w = window.innerWidth, h = window.innerHeight; rendu.setSize(w, h); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 62 : 46; camera.updateProjectionMatrix(); const px = rendu.getPixelRatio(); U.uVue.value.set(w * px, h * px); U.uPx.value = (h * px) / Math.tan((camera.fov * Math.PI) / 360); }
    cadrer(); const taille = new ResizeObserver(recompter); taille.observe(monde); window.addEventListener("resize", recompter);
    let s = ou(window.scrollY), elan = 0, avant = 0, mx = 0, my = 0, cx = 0, cy = 0; const souris = (e: PointerEvent) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; }; window.addEventListener("pointermove", souris, { passive: true });
    const vise = new THREE.Vector3(), M = new THREE.Matrix4(), R = new THREE.Euler(), Q = new THREE.Quaternion(), un = new THREE.Vector3(1, 1, 1), lieu = new THREE.Vector3();
    // Les matières se préparent pendant qu'on lit le héros, pas au premier défilement.
    // Deux jeux : l'écran, et le reflet du lac qui a ses propres réglages.
    let pret = false, parti = false;
    const preparer = async () => {
      try { await rendu.compileAsync(scene, camera); if (parti) return; const avantCible = rendu.getRenderTarget(); rendu.setRenderTarget(lac.getRenderTarget()); const reflet = rendu.compileAsync(scene, camera); rendu.setRenderTarget(avantCible); await reflet; } catch { /* le premier dessin s'en chargera */ }
      if (parti) return;
      const vus = [lac.visible, foret.visible, papier.visible]; lac.visible = foret.visible = papier.visible = true; pos.getPoint(param(3), camera.position); vue.getPoint(param(3), vise); camera.lookAt(vise); camera.updateMatrixWorld(); rendu.render(scene, camera); [lac.visible, foret.visible, papier.visible] = vus; pret = true;
    };
    const attente = window.setTimeout(preparer, 350);
    let moment = -1, debut = 0;
    let dernier = -1, masque = NaN, rendue = 0, lenteur = 16, baisse = 0;
    const image = (now: number) => {
      const ecart = avant ? now - avant : 16, dt = Math.min(0.05, ecart / 1000); avant = now; if (document.hidden || document.documentElement.dataset.ouverture === "pleine") return;
      const but = ou(window.scrollY); if (calme) s = Math.round(but); else { const w = 4.2, f = (elan + w * (s - but)) * dt, e = Math.exp(-w * dt), x = s - but; s = but + (x + f) * e; elan = (elan - w * f) * e; } // un ressort amorti : départ et arrivée en douceur
      // Tant que le héros remplit l'écran, le monde n'est pas visible : rien à calculer.
      const bas = hero ? hero.getBoundingClientRect().bottom : 0, cache = bas > window.innerHeight * 0.97; el.style.visibility = cache ? "hidden" : ""; if (cache || !pret) return;
      // Le paysage sort du noir sous le bord du héros, sans couture.
      const voile = Math.round(Math.max(-window.innerHeight * 0.31, bas)); if (voile !== masque) { masque = voile; voileEl.style.transform = `translate3d(0,${voile - window.innerHeight}px,0)`; }
      if (calme && dernier === s) return; // 60 images par seconde en mouvement, 30 quand on s'arrête pour regarder.
      if (now - rendue < (Math.abs(but - s) < 0.0008 && U.uMoment.value < 0.01 ? 31 : 15)) return; const pas = Math.min(0.1, (now - rendue) / 1000); rendue = now; dernier = s;
      // Le chapitre s'écrit : le monde retient son souffle et se redessine avec lui.
      const ecrit = calme ? -1 : zones.findIndex((z) => z.dataset.impression === "encours");
      if (ecrit >= 0 && ecrit !== moment) { moment = ecrit; debut = now; if (!ecrit) U.uProg.value = 0; }
      if (ecrit < 0 && moment >= 0 && (now - debut > 5200 || zones[moment].dataset.impression)) moment = -1;
      const te = moment < 0 ? 9 : (now - debut) / 1000, vif = moment < 0 ? 0 : passage(0, 0.45, te) * (1 - passage(3.1, 4.9, te));
      U.uMoment.value += (vif - U.uMoment.value) * (1 - Math.exp(-pas * 9));
      if (moment >= 0) { const u = Math.min(1, te / 3.1); U.uFront.value = -1.5 + (moment === 0 ? 32 : moment === 1 ? 17 : 34) * (0.35 * u + 0.65 * u * u * (3 - 2 * u)); U.uOnde.value = moment === 2 ? te * (9 + te * 3.2) : -1; }
      if (!calme) U.uT.value += pas * (1 - 0.6 * U.uMoment.value); const D = donnees.current, k = calme ? 1 : 1 - Math.exp(-pas * 2);
      for (let i = 0; i < NB_FAISCEAUX; i++) { const n = D.disciplines.length, d = i < n * 2 ? D.disciplines[i % n] : null, on = !!d?.validee; force[i] += ((on ? 1 : d || !n ? 0.34 : 0.34 + 0.5 * (D.disciplines.filter((x) => x.validee).length / n)) - force[i]) * k; tons[i].lerp(teinte.set(on && /^#[0-9a-f]{6}$/i.test(d!.couleur) ? d!.couleur : i % 2 ? "#ff8a3a" : "#ffb262"), k); }
      U.uProg.value += (Math.max(0, Math.min(1, D.progression / 100)) - U.uProg.value) * (calme ? 1 : 1 - Math.exp(-pas * (s > 0.7 ? (moment === 0 && te < 0.9 ? 0 : 1.1) : 0))); U.uAube.value = 0.05 + 0.3 * passage(2.4, 3, s) + 0.65 * passage(3.1, 4, s);
      const p = param(Math.max(0, Math.min(4, s))); pos.getPoint(p, camera.position); vue.getPoint(p, vise); cx += (mx - cx) * k; cy += (my - cy) * k;
      camera.position.x += cx * 1.1; camera.position.y -= cy * 0.5; camera.position.y = Math.max(camera.position.y, hauteur(camera.position.x, camera.position.z) + 1.9, 1.6); camera.lookAt(vise); camera.updateMatrixWorld(); ciel.position.copy(camera.position);
      const pres = s > 2.25; lac.visible = pres; papier.visible = pres && nbMissions > 0; foret.visible = s > 0.5;
      if (pres) { const base = points.length - nbMissions; lanternes.forEach((l, i) => { const v = feux.getX(i) + ((D.missions[i] ? 1 : 0.0) - feux.getX(i)) * k; feux.setX(i, v); allume.setX(base + i, v); Q.setFromEuler(R.set(Math.sin(U.uT.value * 0.7 + l.phase) * 0.05, l.phase + U.uT.value * 0.05, Math.cos(U.uT.value * 0.6 + l.phase) * 0.05)); papier.setMatrixAt(i, M.compose(lieu.set(l.x, Math.sin(U.uT.value * 0.8 + l.x) * 0.05 + 0.02 + (moment === 2 ? U.uMoment.value * 1.5 * passage(0, 6, U.uOnde.value - Math.hypot(l.x + 2.5, (l.z + 178) * 0.8)) : 0), l.z), Q, un)); }); feux.needsUpdate = allume.needsUpdate = papier.instanceMatrix.needsUpdate = true; }
      rendu.render(scene, camera);
      // Sur une machine qui peine, on baisse la finesse plutôt que la fluidité.
      lenteur += (Math.min(80, ecart) - lenteur) * 0.03; if (lenteur > 24 && rendu.getPixelRatio() > 0.56 && now - baisse > 1500) { baisse = now; lenteur = 16; rendu.setPixelRatio(Math.max(0.55, rendu.getPixelRatio() * 0.8)); cadrer(); }
    };
    const teinte = new THREE.Color(), quitter = subscribeLobbyFrame(image);
    return () => { parti = true; window.clearTimeout(attente); quitter(); taille.disconnect(); window.removeEventListener("resize", recompter); window.removeEventListener("pointermove", souris); jeter.forEach((x) => x.dispose()); papier.dispose(); lac.dispose(); rendu.dispose(); rendu.domElement.remove(); voileEl.remove(); };
  }, [nbMissions]);
  return <div ref={hote} className="voyage" aria-hidden="true" />;
}
