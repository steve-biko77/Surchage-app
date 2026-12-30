"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { chaleurDuJour, TEINTE_CHALEUR } from "@/lib/domain/chaleur";
import type { BrancheCompetence } from "../LobbySkillTree";

const SOL = -2.35, ECHELLE = 0.74, PIED = -0.42;

const BRUIT = /* glsl */ `
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
${TEINTE_CHALEUR}`;

/** Lumière ajoutée à la page sans jamais assombrir ce qui est derrière la toile. */
const LUMIERE = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

/** Un seul éclat de verre, taillé à la main : sept faces, deux pointes inégales. */
function tailler() {
  const FACES = 7, anneaux = [[2.75, 0.02], [1.35, 0.66], [-0.95, 0.56], [-2.05, 0.02]];
  const grain = (i: number) => { const v = Math.sin(i * 91.7) * 4375.5; return v - Math.floor(v); };
  const pts = anneaux.map(([y, r], a) => Array.from({ length: FACES }, (_, i) => {
    const t = ((i + (grain(i) - 0.5) * 0.34) / FACES) * Math.PI * 2, k = r * (0.86 + grain(i + a * 9) * 0.28);
    return new THREE.Vector3(Math.cos(t) * k, y + (r > 0.1 ? (grain(i * 3 + a) - 0.5) * 0.5 : 0), Math.sin(t) * k);
  }));
  const p: number[] = [];
  for (let a = 0; a < pts.length - 1; a++) for (let i = 0; i < FACES; i++) {
    const j = (i + 1) % FACES, A = pts[a][i], B = pts[a][j], C = pts[a + 1][i], D = pts[a + 1][j];
    for (const v of [A, B, C, B, D, C]) p.push(v.x, v.y, v.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Le foyer du lobby. Une seule idée : la lumière est la constance.
 * Chaque discipline est un faisceau de filaments posé au sol ; validée, elle
 * s'allume et coule vers le cristal, qui chauffe de la braise au blanc.
 * La ligne qui en sort est l'axe : elle continue ensuite dans toute la page.
 */
export function Foyer({ branches, faites, choisie, rotation, reset, impulsion, onChoisir }: {
  branches: BrancheCompetence[]; faites: string[]; choisie: string; rotation: boolean; reset: number;
  impulsion: React.RefObject<number>; onChoisir: (id: string) => void;
}) {
  const hote = useRef<HTMLDivElement>(null);
  const signature = branches.map((b) => b.id + b.couleur).join("|");
  const reglages = useRef({ faites, choisie, rotation, reset, onChoisir });
  useEffect(() => { reglages.current = { faites, choisie, rotation, reset, onChoisir }; });

  useEffect(() => {
    const el = hote.current;
    if (!el) return;
    let rendu: THREE.WebGLRenderer;
    try { rendu = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" }); } catch { return; }
    rendu.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    rendu.setClearColor(0, 0);
    el.appendChild(rendu.domElement);
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)");
    const jeter: { dispose: () => void }[] = [];
    const garde = <T extends { dispose: () => void }>(x: T) => { jeter.push(x); return x; };
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
    const commun = { uT: { value: 0 }, uH: { value: 0.12 }, uE: { value: 0 }, uR: { value: 0 } };

    // ── Le cristal ──
    const geo = garde(tailler());
    const verre = (reflet: boolean) => garde(new THREE.ShaderMaterial({
      uniforms: commun, transparent: true, depthWrite: true, side: reflet ? THREE.BackSide : THREE.FrontSide,
      vertexShader: `varying vec3 vP,vN,vW,vV; void main(){ vP=position; vV=normalize(transpose(mat3(modelMatrix))*(cameraPosition-(modelMatrix*vec4(position,1.)).xyz)); vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uT,uH,uE; varying vec3 vP,vN,vW,vV; ${BRUIT}
      void main(){
        vec3 V=normalize(cameraPosition-vW),N=normalize(vN)*${reflet ? "-1." : "1."};
        float nv=clamp(dot(N,V),0.,1.),fr=pow(1.-nv,3.2);
        vec3 R=refract(-V,N,.66);
        // Distance entre le rayon réfracté et l'axe : la ligne se brise de facette en facette.
        vec2 d=normalize(R.xz+1e-4),o=vW.xz; float ecart=abs(o.x*d.y-o.y*d.x);
        float prof=length(o)/max(length(R.xz),.25);
        vec3 Ro=refract(-normalize(vV),normalize(cross(dFdx(vP),dFdy(vP)))*sign(dot(cross(dFdx(vP),dFdy(vP)),vV)),.66); vec3 q=vP+Ro*prof*.6;
        // Fractures : des plans minces pris dans le verre, qui n'apparaissent que par endroits.
        vec3 w=q+.10*vec3(n3(q*3.),n3(q*3.+7.),n3(q*3.+13.)); float veine=0.;
        for(int i=0;i<5;i++){ float k=float(i); vec3 n=normalize(vec3(sin(k*2.4+.4),.35+.5*sin(k*1.7),cos(k*2.4+.4)));
          float e=abs(dot(w,n)-(fract(k*.618)-.5)*.62-.02*sin(uT*.2+k)); veine+=exp(-e*e*5200.)*smoothstep(.42,.72,n3(q*1.9+k*5.)); veine+=exp(-e*70.)*.10; }
        float ame=exp(-ecart*ecart*2600.)*1.3+exp(-ecart*22.)*.34,nappe=exp(-ecart*ecart*14.);
        float haut=smoothstep(-2.2,-.4,vP.y)*(1.-smoothstep(1.2,2.9,vP.y)*.55);
        float h=uH+uE*.5;
        vec3 chaud=teinte(h),c=vec3(.013,.011,.010);
        c+=chaud*(ame*(.4+h*3.2)+nappe*haut*(.03+h*h*1.5)+veine*haut*(.05+h*.95));
        // Studio : deux grandes lumières douces, et le fil des arêtes.
        vec3 r=reflect(-V,N); float s1=smoothstep(.55,.95,dot(r,normalize(vec3(-.55,.62,.55)))),s2=smoothstep(.72,.98,dot(r,normalize(vec3(.8,.15,.45))));
        c+=vec3(.62,.60,.58)*s1*.10+chaud*s2*.10+mix(vec3(.55,.50,.46),chaud,.6)*fr*(.22+h*.35);
        float a=${reflet ? "clamp((vW.y+7.2)/5.,0.,1.)*.55" : ".97"};
        gl_FragColor=vec4(c/(1.+c*.35),a);
#include <colorspace_fragment>

      }`,
    }));
    const cristal = new THREE.Mesh(geo, verre(false)), reflet = new THREE.Mesh(geo, verre(true));
    reflet.scale.set(ECHELLE, -ECHELLE, ECHELLE);
    scene.add(cristal, reflet);

    // ── Le sol : noir poli, éclairé seulement par le cristal ──
    const sol = new THREE.Mesh(garde(new THREE.PlaneGeometry(60, 60)), garde(new THREE.ShaderMaterial({
      uniforms: commun, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uH,uE,uT; varying vec2 vP; ${BRUIT}
      void main(){ float d=length(vP),h=uH+uE*.6; float g=n3(vec3(vP*1.7,2.))*.6+n3(vec3(vP*7.,5.))*.4;
        float mare=1./(1.+d*d*.55)*(.5+g*.6),loin=exp(-d*.16);
        vec3 c=teinte(h)*(mare*(.02+h*.17)+loin*.012*h);
        gl_FragColor=vec4(c,clamp(mix(.80,.0,smoothstep(9.,20.,d)),0.,1.));
#include <colorspace_fragment>
 }`,
    })));
    sol.rotation.x = -Math.PI / 2; sol.position.y = SOL; sol.renderOrder = 1;
    scene.add(sol);

    // ── L'axe : une ligne, et sa respiration ──
    const HAUT = 15;
    const axe = new THREE.Mesh(garde(new THREE.PlaneGeometry(1.6, HAUT)), garde(new THREE.ShaderMaterial({
      uniforms: commun, transparent: true, depthWrite: false, ...LUMIERE,
      vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uT,uH,uE,uR; varying vec2 vU; ${BRUIT}
      void main(){ float x=abs(vU.x-.5)*1.6,y=vU.y*${HAUT}.,h=uH+uE*.6;
        float fil=exp(-x*x*9000.),lueur=(exp(-x*16.)*.10+exp(-x*5.)*.012)*smoothstep(.8,.45,x);
        float flux=.72+.28*n3(vec3(y*1.3-uT*1.5,uT*.2,0.));
        float montre=smoothstep(0.,.12,uR*1.15-vU.y);
        gl_FragColor=vec4(teinte(h+.12)*(fil*1.5+lueur)*(.32+h*1.25)*flux*montre*(1.-vU.y*.35)*smoothstep(0.,.02,vU.y),1.);
#include <colorspace_fragment>
 }`,
    })));
    axe.position.y = SOL + HAUT / 2; axe.renderOrder = 3;
    scene.add(axe);

    // ── La lueur derrière le cristal ──
    const lueur = new THREE.Mesh(garde(new THREE.PlaneGeometry(13, 13)), garde(new THREE.ShaderMaterial({
      uniforms: commun, transparent: true, depthWrite: false, ...LUMIERE,
      vertexShader: `varying vec2 vU; void main(){ vU=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uH,uE; varying vec2 vU; ${BRUIT} void main(){ float d=length(vU)*2.; float g=pow(max(0.,1.-d),2.2); gl_FragColor=vec4(teinte(uH+uE*.6)*max(0.,g)*(.012+uH*.075+uE*.12),1.);
#include <colorspace_fragment>
gl_FragColor.rgb+=(h3(vec3(gl_FragCoord.xy*.37,3.))-.5)*.014*smoothstep(0.,.02,g); }`,
    })));
    lueur.position.set(0, 0.3, -2.4); scene.add(lueur);

    // ── Les filaments : un faisceau par discipline ──
    const MAX = 16, liste = branches.slice(0, MAX), nb = Math.max(liste.length, 5);
    const allume = new Float32Array(MAX), tons = Array.from({ length: MAX }, (_, i) => new THREE.Color(/^#[0-9a-f]{6}$/i.test(liste[i]?.couleur ?? "") ? liste[i].couleur : "#ffb765"));
    const fil = garde(new THREE.ShaderMaterial({
      uniforms: { ...commun, uA: { value: allume }, uC: { value: tons }, uS: { value: -1 } }, transparent: true, depthWrite: false, ...LUMIERE,
      vertexShader: `attribute float t,b,ph; uniform float uA[${MAX}]; uniform vec3 uC[${MAX}]; uniform float uS; varying float vT,vPh,vA,vS; varying vec3 vC;
        void main(){ int i=int(b+.5); vT=t; vPh=ph; vA=uA[i]; vC=uC[i]; vS=abs(uS-b)<.5?1.:0.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float uT,uH,uE,uR; varying float vT,vPh,vA,vS; varying vec3 vC; ${BRUIT}
        void main(){ float bord=smoothstep(0.,.3,vT)*smoothstep(vT-.08,vT+.02,uR*1.1);
          float onde=pow(.5+.5*sin((vT*5.-uT*(.55+vPh*.4)+vPh)*6.2831),14.);
          vec3 froid=vec3(.30,.255,.21)*(.16+vS*.30+onde*.10*(.3+vS));
          vec3 vif=mix(vC,vec3(1.,.93,.82),.06+smoothstep(.80,1.,vT)*.45+onde*.25);
          gl_FragColor=vec4((froid*.20*(1.-vA)+vif*vA*(.075+vS*.05+onde*.8+uE*.25))*bord*(.45+vPh*.7),1.);
#include <colorspace_fragment>
 }`,
    }));
    {
      const P: number[] = [], T: number[] = [], B: number[] = [], H: number[] = [], PAS = 64;
      let g = 7; const alea = () => { g = (g * 16807) % 2147483647; return (g - 1) / 2147483646; };
      for (let b = 0; b < nb; b++) {
        // Éventail tourné vers la caméra : aucun faisceau n'est caché derrière le cristal.
        const angle = Math.PI * (0.02 + (0.96 * (b + 0.5)) / nb), serp = (alea() - 0.5) * 1.3;
        for (let k = 0; k < 30; k++) {
          const ph = alea(), ecart = (alea() - 0.5) * 2, montee = 0.7 + alea() * 0.9, tour = alea() * 6.28;
          let av: number[] | null = null;
          for (let s = 0; s <= PAS; s++) {
            const t = s / PAS, u = Math.min(1, t / 0.8), r = 13 * Math.pow(1 - u, 1.35) + 0.16;
            const a = angle + (Math.sin(u * 7.5 + serp * 4 + ph * 1.1) * 0.24 + Math.sin(u * 17 + ph * 6) * 0.035) * (1 - u) + ecart * 0.2 * (1 - u * u) + serp * 0.12 * (1 - u);
            const v = Math.max(0, (t - 0.74) / 0.26), rr = r * (1 - v * 0.55), vrille = v * montee * 2.2 + tour * v * 0.18;
            const p = [Math.cos(a + vrille) * rr, SOL + 0.012 + Math.abs(Math.sin(u * 11 + ph * 9)) * 0.03 * (1 - u) + v * v * montee * 1.25, Math.sin(a + vrille) * rr];
            if (av) { P.push(...av, ...p); T.push((s - 1) / PAS, t); B.push(b, b); H.push(ph, ph); }
            av = p;
          }
        }
      }
      const fg = garde(new THREE.BufferGeometry());
      fg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      fg.setAttribute("t", new THREE.Float32BufferAttribute(T, 1));
      fg.setAttribute("b", new THREE.Float32BufferAttribute(B, 1));
      fg.setAttribute("ph", new THREE.Float32BufferAttribute(H, 1));
      const lignes = new THREE.LineSegments(fg, fil); lignes.renderOrder = 2; lignes.frustumCulled = false;
      scene.add(lignes);
    }

    // ── Quelques braises qui montent le long de l'axe ──
    const NB = 70, bp = new Float32Array(NB * 3), bs = new Float32Array(NB);
    for (let i = 0; i < NB; i++) { const a = i * 2.4, r = 0.25 + ((i * 37) % 100) / 45; bp.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3); bs[i] = ((i * 61) % 100) / 100; }
    const bg = garde(new THREE.BufferGeometry());
    bg.setAttribute("position", new THREE.BufferAttribute(bp, 3)); bg.setAttribute("s", new THREE.BufferAttribute(bs, 1));
    const braises = new THREE.Points(bg, garde(new THREE.ShaderMaterial({
      uniforms: { ...commun, uPx: { value: 1 } }, transparent: true, depthWrite: false, ...LUMIERE,
      vertexShader: `attribute float s; uniform float uT,uH,uE,uPx; varying float vA; void main(){ float k=fract(s+uT*(.018+s*.03)); vec3 p=position; p.x+=sin(uT*.3+s*30.)*.2; p.y=${SOL.toFixed(2)}+k*7.; p.xz*=1.-k*.45; vA=sin(k*3.1416)*(.12+uH*.9+uE); vec4 m=modelViewMatrix*vec4(p,1.); gl_PointSize=uPx*(1.+s*1.6)*12./-m.z; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform float uH; varying float vA; ${BRUIT} void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(teinte(uH+.2)*smoothstep(.5,.0,d)*vA*.8,1.);
#include <colorspace_fragment>
 }`,
    })));
    braises.frustumCulled = false; scene.add(braises);

    const cadrer = () => {
      const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), large = window.innerWidth > 900;
      rendu.setSize(w, h); camera.aspect = w / h;
      camera.position.z = large ? 13.5 : 12.6;
      // Le cristal se tient à droite du titre et au-dessus du rituel.
      camera.setViewOffset(w, h, large ? -w * 0.17 : 0, large ? h * 0.13 : h * 0.02, w, h);
      camera.updateProjectionMatrix();
      (braises.material as THREE.ShaderMaterial).uniforms.uPx.value = rendu.getPixelRatio() * (h / 900);
    };
    const taille = new ResizeObserver(cadrer); taille.observe(el); cadrer();

    let glisse = false, x0 = 0, xd = 0, angle = 0.35, elan = 0, mx = 0, my = 0, dernier = reglages.current.reset;
    const bas = (e: PointerEvent) => { glisse = true; xd = x0 = e.clientX; el.setPointerCapture(e.pointerId); };
    const bouge = (e: PointerEvent) => {
      mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5;
      if (glisse) { elan = (e.clientX - x0) * 0.009; angle += elan; x0 = e.clientX; }
    };
    const leve = (e: PointerEvent) => {
      if (glisse && Math.abs(e.clientX - xd) < 6 && liste.length) {
        // Un toucher au sol choisit le faisceau le plus proche.
        const r = el.getBoundingClientRect(), rc = new THREE.Raycaster();
        rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
        const p = rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -SOL), new THREE.Vector3());
        if (p && p.length() < 16) {
          const a = Math.atan2(p.z, p.x), i = Math.round((a / Math.PI - 0.02) / 0.96 * nb - 0.5);
          if (liste[i]) reglages.current.onChoisir(liste[i].id);
        }
      }
      glisse = false;
    };
    el.addEventListener("pointerdown", bas); window.addEventListener("pointermove", bouge, { passive: true });
    el.addEventListener("pointerup", leve); el.addEventListener("pointercancel", leve);
    let visible = true;
    const vue = new IntersectionObserver(([v]) => { visible = v.isIntersecting; }); vue.observe(el);
    const origine = el.parentElement?.querySelector<HTMLElement>("[data-crystal-origin]");
    const cible = new THREE.Vector3();
    let image = 0, pret = 0, avant = performance.now(), cx = 0, cy = 0;
    if (calme.matches) commun.uR.value = 1;
    const boucle = () => {
      image = requestAnimationFrame(boucle);
      const m = performance.now(), dt = Math.min((m - avant) / 1000, 0.05); avant = m;
      // Sous l'eau de l'ouverture, rien à montrer : l'axe s'élance quand l'onde le découvre.
      const ouverture = document.documentElement.dataset.ouverture; if (ouverture === "pleine" && pret > 3) return; pret++;
      if (!visible || document.hidden) return;
      const r = reglages.current, vivant = r.rotation && !calme.matches;
      if (vivant) commun.uT.value += dt * (1 + impulsion.current * 1.6);
      if (ouverture !== "pleine") commun.uR.value = Math.min(1, commun.uR.value + dt / 2.2);
      if (dernier !== r.reset) { dernier = r.reset; angle = 0.35; elan = 0; }
      if (!glisse) { elan *= Math.exp(-dt * 3); angle += elan + (vivant ? dt * 0.09 : 0); }
      const faitesNb = liste.filter((b) => r.faites.includes(b.id)).length, vise = chaleurDuJour(faitesNb, liste.length);
      commun.uH.value += (vise - commun.uH.value) * (calme.matches ? 1 : 1 - Math.exp(-dt * 1.7));
      const e = impulsion.current; impulsion.current = e < 0.004 ? 0 : e * Math.exp(-dt * 2.2);
      commun.uE.value = calme.matches ? 0 : e;
      liste.forEach((b, i) => { allume[i] += ((r.faites.includes(b.id) ? 1 : 0) - allume[i]) * (calme.matches ? 1 : 1 - Math.exp(-dt * 3)); });
      fil.uniforms.uS.value = liste.findIndex((b) => b.id === r.choisie);
      const souffle = vivant ? Math.sin(commun.uT.value * 0.9) * 0.05 : 0;
      cristal.rotation.y = angle; cristal.position.y = PIED + souffle; cristal.scale.setScalar(ECHELLE * (1 + commun.uE.value * 0.03));
      reflet.rotation.y = angle; reflet.position.y = 2 * SOL - PIED - souffle;
      const k = 1 - Math.exp(-dt * 3); cx += ((vivant ? mx : 0) - cx) * k; cy += ((vivant ? my : 0) - cy) * k;
      camera.position.x = cx * 1.6; camera.position.y = 1.15 - cy * 0.8;
      camera.lookAt(0, -0.1, 0); camera.updateMatrixWorld();
      axe.rotation.y = Math.atan2(camera.position.x, camera.position.z);
      if (origine) { cible.set(0, PIED + 0.2, 0).project(camera); origine.style.left = `${(cible.x + 1) * 0.5 * el.clientWidth}px`; origine.style.top = `${(1 - cible.y) * 0.5 * el.clientHeight}px`; }
      rendu.render(scene, camera);
    };
    boucle();
    return () => {
      cancelAnimationFrame(image); taille.disconnect(); vue.disconnect();
      el.removeEventListener("pointerdown", bas); window.removeEventListener("pointermove", bouge);
      el.removeEventListener("pointerup", leve); el.removeEventListener("pointercancel", leve);
      jeter.forEach((x) => x.dispose()); rendu.dispose(); rendu.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  return <div ref={hote} className="world-canvas" role="img" aria-label="Le cristal du jour. Glisse pour le tourner ; il chauffe à chaque discipline validée." />;
}
