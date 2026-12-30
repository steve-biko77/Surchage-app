"use client";

import { useEffect, useRef, useState } from "react";

import * as THREE from "three";

import CanvasAxe from "./LobbyAxeCanvas";



type Branch = { id:string; couleur:string; joursValides?:number; missionsTerminees?:number };

type Props = { branches:Branch[]; selectedId:string; rotation:boolean; onSelect?:(id:string)=>void };



export default function LobbyAxe({branches,selectedId,rotation,onSelect}:Props) {

  const host=useRef<HTMLDivElement>(null);

  const settings=useRef({branches,selectedId,rotation,onSelect});

  const [fallback,setFallback]=useState(false);

  useEffect(()=>{settings.current={branches,selectedId,rotation,onSelect};},[branches,selectedId,rotation,onSelect]);

  const signature=branches.map(b=>b.id+":"+b.couleur).join("|");

  useEffect(()=>{

    const el=host.current;

    if(!el || fallback) return;

    let renderer:THREE.WebGLRenderer;

    try { renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"}); }

    catch { setFallback(true); return; }

    renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));

    renderer.setClearColor(0,0);

    renderer.outputColorSpace=THREE.SRGBColorSpace;

    el.appendChild(renderer.domElement);

    const scene=new THREE.Scene(), world=new THREE.Group();

    scene.add(world);

    const camera=new THREE.PerspectiveCamera(36,1,.1,60);

    camera.position.set(0,2.1,10.8); camera.lookAt(0,.1,0);

    scene.add(new THREE.AmbientLight(0xffe6c8,2.3));

    const key=new THREE.DirectionalLight(0xffd9a8,3); key.position.set(4,6,5); scene.add(key);

    const rim=new THREE.PointLight(0xff9a3d,24,18); rim.position.set(-2,1,-2); scene.add(rim);

    const stemGeo=new THREE.CylinderGeometry(.76,1,1,7);

    const leafGeo=new THREE.OctahedronGeometry(1,0);

    const ringGeo=new THREE.TorusGeometry(1,.012,5,80);

    const baseGeo=new THREE.CylinderGeometry(1.48,1.65,.18,32);

    const baseMat=new THREE.MeshStandardMaterial({color:0x1c1612,metalness:.65,roughness:.3});

    const base=new THREE.Mesh(baseGeo,baseMat); base.position.y=-2.24; world.add(base);

    const ringMat=new THREE.MeshBasicMaterial({color:0xffb765,transparent:true,opacity:.75});

    const ring=new THREE.Mesh(ringGeo,ringMat); ring.rotation.x=Math.PI/2; ring.scale.setScalar(1.5); ring.position.y=-2.13; world.add(ring);

    const materials:THREE.Material[]=[baseMat,ringMat];

    const bark=new THREE.MeshStandardMaterial({color:0x8a6a4a,emissive:0x4a2408,emissiveIntensity:1.2,metalness:.45,roughness:.3});

    materials.push(bark);

    type Segment={mesh:THREE.Mesh; start:THREE.Vector3; end:THREE.Vector3; radius:number; from:number; to:number; branch:string};

    const segments:Segment[]=[];

    const leaves:{mesh:THREE.Mesh; at:number; branch:string; size:number}[]=[];

    const pick:THREE.Mesh[]=[];

    const mats=new Map<string,THREE.MeshStandardMaterial>();

    let seed=23;

    const random=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};

    const vec=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);

    function branchPath(points:THREE.Vector3[], radius:number, count:number, id:string, mat:THREE.Material, start:number, end:number) {

      const curve=new THREE.CatmullRomCurve3(points);

      for(let j=0;j<count;j++){

        const a=curve.getPoint(j/count), b=curve.getPoint((j+1)/count);

        const mesh=new THREE.Mesh(stemGeo,mat); world.add(mesh);

        segments.push({mesh,start:a,end:b,radius:radius*(1-j/count*.7),from:start+(end-start)*j/count,to:start+(end-start)*(j+1)/count,branch:id});

      }

      return curve;

    }

    branchPath([vec(0,-2.14,0),vec(-.13,-1.3,0),vec(.08,-.6,.03),vec(0,.12,0)],.23,18,"trunk",bark,0,1);

    for(let i=0;i<8;i++){

      const a=i*Math.PI/4;

      branchPath([vec(0,-1.75,0),vec(Math.cos(a)*.6,-2.03,Math.sin(a)*.6),vec(Math.cos(a)*1.3,-2.12,Math.sin(a)*1.3)],.1,6,"trunk",bark,0,1);

    }

    const list=settings.current.branches;

    list.forEach((b,i)=>{

      const color=new THREE.Color(/^#[0-9a-f]{6}$/i.test(b.couleur)?b.couleur:"#ffb765");

      const mat=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.75,metalness:.35,roughness:.28});

      mats.set(b.id,mat);materials.push(mat);

      const a=i*Math.PI*2/Math.max(1,list.length)+.4;

      const dir=vec(Math.cos(a),0,Math.sin(a)), side=vec(-Math.sin(a),0,Math.cos(a));

      const origin=vec(0,-.8+(i%3)*.25,0);

      const tip=dir.clone().multiplyScalar(1.55+random()*.35); tip.y=1.5+random()*.8;

      const mid=dir.clone().multiplyScalar(.7); mid.y=.05;

      const curve=branchPath([origin,mid,tip],.13,13,b.id,mat,0,.72);

      for(let j=0;j<4;j++){

        const t=.39+j*.15, from=curve.getPoint(t);

        const end=from.clone().addScaledVector(dir,.38).addScaledVector(side,(j%2?1:-1)*(.38+random()*.28));

        end.y+=.55+random()*.38;

        const bend=from.clone().lerp(end,.55);bend.y-=.1;

        branchPath([from,bend,end],.046,6,b.id,mat,.34+j*.085,.78+j*.065);

        for(let k=0;k<7;k++){

          const mesh=new THREE.Mesh(leafGeo,mat);

          mesh.position.copy(end).addScaledVector(side,(k-1)*.14);

          mesh.position.y+=k===1?.12:0;

          mesh.rotation.set(random(),a,random()*.7);

          mesh.userData.branchId=b.id;

          world.add(mesh);pick.push(mesh);leaves.push({mesh,branch:b.id,at:.78+j*.065,size:.15+random()*.09});

        }

      }

    });

    const dustGeo=new THREE.BufferGeometry(), dust=new Float32Array(180*3);

    for(let i=0;i<180;i++){dust[i*3]=(random()-.5)*5;dust[i*3+1]=random()*5-2.2;dust[i*3+2]=(random()-.5)*4;}

    dustGeo.setAttribute("position",new THREE.BufferAttribute(dust,3));

    const dustMat=new THREE.PointsMaterial({color:0xffd2a0,size:.034,transparent:true,opacity:.75,depthWrite:false});

    materials.push(dustMat);const motes=new THREE.Points(dustGeo,dustMat);world.add(motes);

    const resize=()=>{

      const w=Math.max(1,el.clientWidth),h=Math.max(1,el.clientHeight);

      renderer.setSize(w,h); camera.aspect=w/h;

      camera.position.z=camera.aspect<.9?12.8:10.4;camera.updateProjectionMatrix();

    };

    const ro=new ResizeObserver(resize);ro.observe(el);resize();

    let visible=false,drag=false,last=0,start=0,angle=0,frame=0,elapsed=0,previous=performance.now();

    const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;});io.observe(el);

    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");

    const down=(e:PointerEvent)=>{drag=true;start=last=e.clientX;el.setPointerCapture(e.pointerId);};

    const move=(e:PointerEvent)=>{if(drag){angle+=(e.clientX-last)*.012;last=e.clientX;}};

    const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();

    const up=(e:PointerEvent)=>{

      if(drag && Math.abs(e.clientX-start)<6){

        const r=el.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);

        ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(pick).find(h=>h.object.visible);

        if(hit) settings.current.onSelect?.(hit.object.userData.branchId as string);

      } drag=false;

    };

    el.addEventListener("pointerdown",down);el.addEventListener("pointermove",move);el.addEventListener("pointerup",up);el.addEventListener("pointercancel",up);

    const growth:Record<string,number>={trunk:0};

    const direction=new THREE.Vector3(),position=new THREE.Vector3(),axis=vec(0,1,0);

    const animate=()=>{

      frame=requestAnimationFrame(animate);

      const now=performance.now(),dt=Math.min(.05,(now-previous)/1000);previous=now;

      if(!visible || document.hidden) return;

      elapsed+=dt;

      if(settings.current.rotation && !reduced.matches && !drag) angle+=dt*.15;

      world.rotation.y=angle;

      growth.trunk=reduced.matches?1:Math.min(1,(growth.trunk??0)+dt*.85);

      for(const b of settings.current.branches){

        const goal=Math.min(1,.48+.52*(1-Math.exp(-((b.joursValides??0)+(b.missionsTerminees??0)*.35)/8)));

        growth[b.id]=reduced.matches?goal:Math.min(goal,(growth[b.id]??0)+dt*.52);

        const mat=mats.get(b.id);

        if(mat) mat.emissiveIntensity=settings.current.selectedId===b.id?1.5:.65;

      }

      for(const s of segments){

        const f=Math.max(0,Math.min(1,((growth[s.branch]??0)-s.from)/(s.to-s.from)));

        s.mesh.visible=f>.001;if(!s.mesh.visible) continue;

        direction.subVectors(s.end,s.start).multiplyScalar(f);

        const len=direction.length();position.copy(s.start).addScaledVector(direction,.5);

        s.mesh.position.copy(position);s.mesh.quaternion.setFromUnitVectors(axis,direction.normalize());

        s.mesh.scale.set(s.radius,len,s.radius);

      }

      for(const l of leaves){

        const f=Math.max(0,Math.min(1,((growth[l.branch]??0)-l.at)/.12));

        l.mesh.visible=f>0;l.mesh.scale.set(l.size*.55*f,l.size*f,l.size*.55*f);

      }

      motes.rotation.y=reduced.matches?0:Math.sin(elapsed*.2)*.12;

      renderer.render(scene,camera);

    };

    animate();

    return()=>{

      cancelAnimationFrame(frame);ro.disconnect();io.disconnect();

      el.removeEventListener("pointerdown",down);el.removeEventListener("pointermove",move);el.removeEventListener("pointerup",up);el.removeEventListener("pointercancel",up);

      [stemGeo,leafGeo,ringGeo,baseGeo,dustGeo].forEach(g=>g.dispose());materials.forEach(m=>m.dispose());

      renderer.dispose();renderer.domElement.remove();

    };

  // Rebuild the scene only when the branch structure changes.

  // eslint-disable-next-line react-hooks/exhaustive-deps

  },[signature,fallback]);

  if(fallback) return <CanvasAxe branches={branches} selectedId={selectedId} rotation={rotation}/>;

  return <div ref={host} className="lobby-axe lobby-axe-3d" role="img" aria-label="Arbre en volume, glisse pour le tourner à 360 degrés."/>;

}
