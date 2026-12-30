"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import { disciplineColor } from "./DisciplineGlyph";
import { RituelDuJour } from "./rituel/RituelDuJour";
import { lancerComete } from "./rituel/comete";
import { ArrowRight, Compass, Layers3, Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import type { BrancheCompetence } from "./LobbySkillTree";

type WorldProps = {
  branches: BrancheCompetence[]; chemin: string[]; titre: string; niveau: number; xp: number;
  prochainTitre: string; objectif: string | null; progression: number | null;
  etape: { texte: string; date: string; xp: number } | null;
};

function Scene({ color, rotation, reset, branches, selected, impulsion, onSelect }: {
  color: string; rotation: boolean; reset: number; branches: BrancheCompetence[];
  selected: string; impulsion: React.RefObject<number>; onSelect: (id: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  // Une discipline ajoutée doit apparaître en orbite sans recharger la page.
  const signature = branches.map((b) => b.id + b.couleur).join("|");
  const settings = useRef({ color, rotation, reset, selected, onSelect });
  useEffect(() => { settings.current = { color, rotation, reset, selected, onSelect }; }, [color, rotation, reset, selected, onSelect]);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" }); }
    catch { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, .1, 80);
    camera.position.set(0, 2.1, 13);
    scene.add(new THREE.AmbientLight(0x9acfff, 2.1));
    const key = new THREE.DirectionalLight(0xffdfae, 3.2);
    key.position.set(4, 7, 3); scene.add(key);
    const light = new THREE.PointLight(0x45baff, 38, 20);
    light.position.set(-2, 1, 3); scene.add(light);
    const rim = new THREE.PointLight(0x56ffe0, 28, 16);
    rim.position.set(2, -1, -3); scene.add(rim);
    const world = new THREE.Group(); scene.add(world);
    const core = new THREE.Group(); world.add(core);
    let seed = 41;
    const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const crystal = new THREE.MeshPhysicalMaterial({ color: 0x86e9ff, emissive: 0x126c9c, emissiveIntensity: 1.2, metalness: .28, roughness: .18, flatShading: true });
    const crystal2 = new THREE.MeshStandardMaterial({ color: 0x82ffdc, emissive: 0x125d69, emissiveIntensity: 1.1, metalness: .35, roughness: .24, flatShading: true });
    const shard = new THREE.OctahedronGeometry(1, 0);
    const main = new THREE.Mesh(shard, crystal);
    main.scale.set(.72, 2.35, .72); main.position.y = .55; core.add(main);
    const wire = new THREE.Mesh(shard, new THREE.MeshBasicMaterial({ color: 0xc3faff, wireframe: true, transparent: true, opacity: .48 }));
    wire.scale.set(.8, 2.38, .8); wire.position.y = .55; core.add(wire);
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      const mesh = new THREE.Mesh(shard, i % 2 ? crystal : crystal2);
      mesh.position.set(Math.cos(a) * 1.05, -.55 + random() * .65, Math.sin(a) * 1.05);
      mesh.scale.set(.19 + random() * .12, .65 + random() * .75, .19 + random() * .12);
      mesh.rotation.set(Math.sin(a) * .32, a, -Math.cos(a) * .32); core.add(mesh);
    }
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x163850, metalness: .68, roughness: .38, flatShading: true });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x25445c, metalness: .32, roughness: .66, flatShading: true });
    const gold = new THREE.MeshStandardMaterial({ color: 0xe9bb72, emissive: 0x58340c, emissiveIntensity: .55, metalness: .7, roughness: .26 });
    const glow = new THREE.MeshBasicMaterial({ color: 0x75ddff, transparent: true, opacity: .85 });
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.75, .26, 12), baseMat);
    platform.position.y = -1.72; world.add(platform);
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(1.86, .65, 1.18, 9, 2), stoneMat);
    rock.position.y = -2.37; world.add(rock);
    for (let i = 0; i < 17; i++) {
      const a = i * Math.PI * 2 / 17;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.2 + random() * .28, 0), stoneMat);
      m.position.set(Math.cos(a) * 1.65, -2.05 - random() * .38, Math.sin(a) * 1.65);
      m.scale.y = .6 + random(); m.rotation.set(random(), a, random()); world.add(m);
    }
    const rings: THREE.Group[] = [];
    function ring(radius: number, y: number, material: THREE.Material, tilt = 0) {
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, .018, 6, 100), material);
      mesh.rotation.x = Math.PI / 2; group.add(mesh);
      group.position.y = y; group.rotation.z = tilt; world.add(group); rings.push(group);
    }
    ring(2.02, -1.55, gold); ring(1.7, -1.52, glow);
    ring(2.65, -.55, glow, .16); ring(2.85, .3, gold, -.22);
    const paths: THREE.CatmullRomCurve3[] = [];
    const lineMat = new THREE.LineBasicMaterial({ color: 0x62cfff, transparent: true, opacity: .46, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI * 2 / 12;
      const points: THREE.Vector3[] = [];
      for (let j = 0; j <= 12; j++) {
        const t = j / 12, r = .34 + Math.sin(t * Math.PI) * (1.05 + (i % 5) * .16), angle = a + t * 1.7;
        points.push(new THREE.Vector3(Math.cos(angle) * r, -1.5 + t * 3.8, Math.sin(angle) * r));
      }
      const curve = new THREE.CatmullRomCurve3(points); paths.push(curve);
      world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(55)), lineMat));
    }
    const nodes: THREE.Mesh[] = [];
    const nodeRings: THREE.Mesh[] = [];
    branches.forEach((branch, i) => {
      const a = i * Math.PI * 2 / Math.max(1, branches.length);
      const position = new THREE.Vector3(Math.cos(a) * 3.35, -.25 + Math.sin(a) * .75, Math.sin(a) * 3.35);
      const tint = /^#[0-9a-f]{6}$/i.test(branch.couleur) ? branch.couleur : "#62d5ff";
      const material = new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: .8, metalness: .35, roughness: .2, flatShading: true });
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(.22, 0), material);
      node.position.copy(position); node.userData.branchId = branch.id; world.add(node); nodes.push(node);
      const orbit = new THREE.Mesh(new THREE.TorusGeometry(.32, .012, 5, 40), new THREE.MeshBasicMaterial({ color: tint }));
      orbit.position.copy(position); orbit.rotation.x = Math.PI / 2; world.add(orbit); nodeRings.push(orbit);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -1.5, 0), position.clone().multiplyScalar(.55).add(new THREE.Vector3(0, -.55, 0)), position);
      world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(32)), new THREE.LineBasicMaterial({ color: tint, transparent: true, opacity: .6 })));
    });
    const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, "rgba(255,255,255,1)"); gradient.addColorStop(.15, "rgba(170,235,255,.85)");
      gradient.addColorStop(.45, "rgba(70,170,255,.24)"); gradient.addColorStop(1, "rgba(40,120,255,0)");
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
    }
    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, color: 0x69d7ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const halo = new THREE.Sprite(spriteMat); halo.scale.set(5, 5, 1); halo.position.set(0, .45, -.7); world.add(halo);
    const sparks: THREE.Sprite[] = [];
    for (let i = 0; i < 65; i++) {
      const s = new THREE.Sprite(spriteMat), size = .05 + random() * .15;
      s.scale.set(size, size, 1); world.add(s); sparks.push(s);
    }
    const dustGeo = new THREE.BufferGeometry(), dust = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i++) { dust[i*3] = (random()-.5)*18; dust[i*3+1] = (random()-.5)*12; dust[i*3+2] = -2-random()*12; }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dust, 3));
    scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xa2e6ff, size: .035, transparent: true, opacity: .7, depthWrite: false })));
    const size = () => {
      const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h); camera.aspect = w / h; camera.position.z = w / h < .85 ? 15 : 10.5; camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(size); observer.observe(el); size();
    let dragging = false, lastX = 0, startX = 0, angle = 0, pointerX = 0, pointerY = 0;
    let lastReset = settings.current.reset;
    const down = (e: PointerEvent) => { dragging = true; startX = lastX = e.clientX; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      pointerX = ((e.clientX-rect.left)/rect.width-.5) * .42;
      pointerY = ((e.clientY-rect.top)/rect.height-.5) * .22;
      if (dragging) { angle += (e.clientX-lastX)*.009; lastX = e.clientX; }
    };
    const up = (e: PointerEvent) => {
      if (dragging && Math.abs(e.clientX - startX) < 6) {
        const rect = el.getBoundingClientRect();
        pointer.set((e.clientX-rect.left)/rect.width*2-1, -(e.clientY-rect.top)/rect.height*2+1);
        raycaster.setFromCamera(pointer, camera);
        const hit = raycaster.intersectObjects(nodes)[0];
        if (hit) settings.current.onSelect(hit.object.userData.branchId as string);
      }
      dragging = false;
    };
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true;
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    intersection.observe(el);
    const target = new THREE.Color();
    let frame = 0, time = 0, previous = performance.now();
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min((now - previous) / 1000, .05); previous = now;
      if (!visible || document.hidden) return;
      if (!reduced.matches && settings.current.rotation) time += dt;
      if (lastReset !== settings.current.reset) { angle = -time * .13; lastReset = settings.current.reset; }
      world.rotation.y = angle + time * .13;
      core.position.y = Math.sin(time * 1.8) * .055; core.rotation.y = time * .24;
      rings[2].rotation.y = time * .32; rings[3].rotation.y = -time * .2;
      sparks.forEach((s, i) => { const t = (time * .11 + i / sparks.length) % 1; s.position.copy(paths[i % paths.length].getPoint(t)); });
      nodes.forEach((node, i) => {
        const active = node.userData.branchId === settings.current.selected;
        node.scale.setScalar(active ? 1.45 + Math.sin(time*2)*.08 : 1);
        node.rotation.y = time*.6 + i;
        nodeRings[i].scale.setScalar(active ? 1.25 : 1);
      });
      target.set(settings.current.color);
      spriteMat.color.lerp(target, .06); lineMat.color.lerp(target, .06); light.color.lerp(target, .06);
      // Impact d'une validation : le cristal s'embrase puis retombe.
      const elan = impulsion.current;
      impulsion.current = elan < .004 ? 0 : elan * Math.exp(-dt * 2.4);
      light.intensity = 38 + elan * 110; rim.intensity = 28 + elan * 60;
      halo.scale.setScalar(5 + elan * 3.2);
      crystal.emissiveIntensity = 1.2 + elan * 1.5; crystal2.emissiveIntensity = 1.1 + elan * 1.5;
      if (!reduced.matches) { core.scale.setScalar(1 + elan * .05); time += dt * elan * 2.2; }
      camera.position.x += ((reduced.matches ? 0 : pointerX) - camera.position.x) * .035;
      camera.position.y += ((2.1 + (reduced.matches ? 0 : -pointerY)) - camera.position.y) * .035;
      camera.lookAt(0, .05, 0); camera.updateMatrixWorld();
      const origin=el.parentElement?.querySelector<HTMLElement>("[data-crystal-origin]");
      if(origin && paths[0]){
        const point=world.localToWorld(paths[0].getPoint(.42)).project(camera);
        origin.style.left=((point.x+1)*.5*el.clientWidth)+"px";
        origin.style.top=((-point.y+1)*.5*el.clientHeight)+"px";
      }
      renderer.render(scene, camera);
    };
    animate();
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); intersection.disconnect();
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
      const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) geometries.add(obj.geometry);
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points || obj instanceof THREE.Sprite) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material]; mats.forEach((m) => materials.add(m));
        }
      });
      geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose()); texture.dispose();
      renderer.dispose(); renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  return <div ref={host} className="world-canvas" aria-label="Axe de compétences en 3D. Glisse horizontalement pour le tourner." />;
}

const liens = [["/jour","Jour"],["/objectifs","Objectifs"],["/disciplines","Disciplines"],["/recurrentes","Routines"],["/journal","Journal"],["/realisations","Trophées"],["/rapport","Rapport"],["/semaine","Semaine"]];
export default function LobbyWorld({ branches, titre, niveau, xp, prochainTitre, objectif, progression, etape, chemin }: WorldProps) {
  const [selected, setSelected] = useState(branches[0]?.id ?? "");
  const [rotation, setRotation] = useState(true);
  const [reset, setReset] = useState(0);
  const active = branches.find((b) => b.id === selected);
  const impulsion = useRef(0);
  const origine = useRef<HTMLSpanElement>(null);
  function celebrer(depuis: HTMLElement, couleur: string, complet: boolean) {
    lancerComete(depuis, origine.current, couleur, () => { impulsion.current = complet ? 2.2 : 1; });
  }
  const color = disciplineColor(active?.couleur ?? "");
  useEffect(() => { if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setRotation(false); }, []);
  return <section className="world-lobby" data-motion={rotation ? "on" : "off"} style={{ "--world-accent": color } as React.CSSProperties}>
    <div className="world-atmosphere" aria-hidden="true" />
    <div className="world-scene">
      <span className="crystal-origin" ref={origine} data-crystal-origin aria-hidden="true"/>
      <div className="world-fallback" aria-hidden="true"><i/><b/><span/></div>
      <Scene color={color} rotation={rotation} reset={reset} branches={branches} selected={selected} impulsion={impulsion} onSelect={setSelected} />
      <div className="world-scene-tools">
        <button type="button" onClick={() => setRotation(!rotation)} aria-label={rotation ? "Mettre les animations en pause" : "Reprendre les animations"}>{rotation ? <Pause size={16}/> : <Play size={16}/>}</button>
        <button type="button" onClick={() => setReset((v) => v+1)} aria-label="Recentrer l’axe"><RotateCcw size={16}/></button>
      </div>
      <span className="world-scene-caption"><span/> AXE DES COMPÉTENCES · 360°</span>
    </div>
    <header className="world-header">
      <Link href="/lobby" className="world-brand"><span><Compass size={23}/></span><b>Productivity<small>PERSONAL OS</small></b></Link>
      <nav className="world-nav" aria-label="Navigation du lobby">{liens.slice(0,4).map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        <details><summary>Plus</summary><div>{liens.slice(4).map(([href,label]) => <Link key={href} href={href}>{label}</Link>)}</div></details>
      </nav>
      <Link href="/realisations" className="world-rank"><span><Sparkles size={18}/></span><b>Niv. {niveau}<small>{titre}</small></b></Link>
    </header>
    <div className="world-content">
      <p className="world-kicker"><i/> LOBBY PERSONNEL</p>
      <h1>Ton axe.<br/>{" "}<em>Ton terrain.</em></h1>
      <p className="world-intro">Chaque discipline validée nourrit le cristal.</p>
      <div className="world-quest">
        <span className="world-quest-label"><Layers3 size={15}/> QUÊTE PRINCIPALE</span>
        <strong>{objectif ?? "Choisir un premier objectif"}</strong>
        {chemin.length > 1 && <div className="world-path" aria-label="Parcours de l’objectif">{chemin.slice(1).map((nom, i) => <span key={i}>↳ {nom}</span>)}</div>}
        {progression !== null && <div className="world-progress"><i><b style={{width: progression + "%"}}/></i><small>{progression}%</small></div>}
        {etape && <p>Prochaine étape · {etape.texte} <b>+{etape.xp} XP</b></p>}
        <Link href={etape ? "/jour?date=" + etape.date : "/objectifs"}>{etape ? "Ouvrir la mission" : "Explorer les objectifs"} <ArrowRight size={17}/></Link>
      </div>
      <Link className="world-level" href="/realisations"><span>PROGRESSION · NIVEAU {niveau}</span><b>{xp} / 300 XP</b><i><u style={{width: xp/3 + "%"}}/></i><small>Vers {prochainTitre}</small></Link>
    </div>
    <div className="world-zones">
      <RituelDuJour branches={branches} choisie={selected} anime={rotation} onChoisir={setSelected} onValider={celebrer} />
    </div>
    <a className="world-scroll" href="#lobby-objectif">Suivre l’axe ↓</a>
  </section>;
}
