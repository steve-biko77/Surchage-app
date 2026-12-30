"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { subscribeLobbyFrame } from "./lobbyScroll";

/** One spatial scene follows the whole lobby. Coordinates are measured in page pixels. */
export default function LobbyFilamentScene({tons}:{tons:(string|null)[]}){
  const host=useRef<HTMLDivElement>(null),tonsRef=useRef(tons),repeindre=useRef<(()=>void)|null>(null),cle=tons.join();
  useEffect(()=>{
    const el=host.current,root=el?.closest<HTMLElement>(".journey-world");
    if(!el || !root) return;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});}
    catch{return;}
    renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));
    renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(0,1,0,-1,.1,2000);
    camera.position.z=800;
    const journey=new THREE.Group();
    scene.add(journey);
    const resources=new Set<{dispose:()=>void}>();
    const keep=<T extends {dispose:()=>void}>(v:T)=>{resources.add(v);return v;};
    const light=keep(new THREE.MeshBasicMaterial({color:0xffe3bd,transparent:true,opacity:.94,blending:THREE.AdditiveBlending,depthWrite:false}));
    const bloom=keep(new THREE.MeshBasicMaterial({color:0xff9a3d,transparent:true,opacity:.19,blending:THREE.AdditiveBlending,depthWrite:false}));
    const mist=keep(new THREE.MeshBasicMaterial({color:0xff7a22,transparent:true,opacity:.045,blending:THREE.AdditiveBlending,depthWrite:false}));
    const head=new THREE.Group();journey.add(head);
    const ball=keep(new THREE.SphereGeometry(3,10,8));
    head.add(new THREE.Mesh(ball,light));
    const canvas=document.createElement("canvas");canvas.width=canvas.height=64;
    const ctx=canvas.getContext("2d");
    if(ctx){const g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,"#fff4e2");g.addColorStop(.14,"#ffc987bb");g.addColorStop(.5,"#ff8f3333");g.addColorStop(1,"#ff7a1a00");ctx.fillStyle=g;ctx.fillRect(0,0,64,64);}
    const texture=keep(new THREE.CanvasTexture(canvas));
    const spriteMat=keep(new THREE.SpriteMaterial({map:texture,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    const halo=new THREE.Sprite(spriteMat);halo.scale.set(48,48,1);head.add(halo);
    const dustGeo=keep(new THREE.SphereGeometry(1,5,4));
    const motes=Array.from({length:24},()=>{const m=new THREE.Mesh(dustGeo,light);journey.add(m);return m;});
    let width=1,height=1;
    let tubes:THREE.Mesh[]=[],curve:THREE.CatmullRomCurve3|null=null,segments=720;
    const tubeGeos:THREE.BufferGeometry[]=[];
    let signature="",lastBuild=0,lastTime=0,time=0;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
    const anchors=[...root.querySelectorAll<HTMLElement>("[data-journey-pin]")];
    const origin=root.querySelector<HTMLElement>("[data-crystal-origin]");
    const hero=root.querySelector<HTMLElement>(".journey-hero");
    const docPoint=(node:Element)=>{const r=node.getBoundingClientRect();return new THREE.Vector3(r.left+r.width/2,-(r.top+r.height/2+window.scrollY),0);};
    const rebuild=(now:number)=>{
      if(!origin || !hero || !anchors.length) return;
      const source=docPoint(origin),heroRect=hero.getBoundingClientRect();
      const bottom=heroRect.bottom+window.scrollY-10;
      const pins=anchors.map(docPoint);
      const next=[width,height,source.x.toFixed(0),source.y.toFixed(0),bottom,...pins.flatMap(p=>[p.x.toFixed(0),p.y.toFixed(0)])].join(",");
      if(next===signature || now-lastBuild<80) return;
      signature=next;lastBuild=now;
      const points=[source];
      const edgeX=width<641?width-9:source.x;
      if(width<641) points.push(new THREE.Vector3(edgeX,source.y-20,12));
      points.push(new THREE.Vector3(edgeX,-bottom+16,20));
      points.push(new THREE.Vector3(pins[0].x,-bottom,0));
      for(const pin of pins){
        const prev=points[points.length-1],dy=pin.y-prev.y;
        if(Math.abs(dy)>130) points.push(new THREE.Vector3(pin.x+Math.min(20,width*.02),prev.y+dy*.5,35));
        points.push(pin.clone());
      }
      const nextCurve=new THREE.CatmullRomCurve3(points,false,"centripetal");
      semer(source,bottom);
      nextCurve.arcLengthDivisions=800;nextCurve.updateArcLengths();curve=nextCurve;
      tubes.forEach(t=>journey.remove(t));tubeGeos.forEach(g=>g.dispose());tubeGeos.length=0;
      tubes=[1.15,4,10].map((radius,i)=>{
        const geo=new THREE.TubeGeometry(nextCurve,segments,radius,5,false);tubeGeos.push(geo);
        const mesh=new THREE.Mesh(geo,[light,bloom,mist][i]);journey.add(mesh);return mesh;
      });
    };
    const gerbe=keep(new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,depthWrite:false}));
    let brins:THREE.Mesh[]=[];const BRAISES=["#ffb262","#ff8a3a","#ffd9a3","#ff9a45","#ffc27c","#ff7a2e","#ffe3bd"];
    const semer=(source:THREE.Vector3,bottom:number)=>{
      brins.forEach(b=>{journey.remove(b);b.geometry.dispose();});
      brins=BRAISES.map((braise,i)=>{
        const choix=tonsRef.current,ton=(i<choix.length*2-1?choix[(i+1)%choix.length]:null)??braise;
        const k=(i-3)/3,fin=bottom+height*.4,cible=width*(.5+k*.46);
        const c=new THREE.CatmullRomCurve3([source.clone(),new THREE.Vector3(source.x+k*width*.05,source.y-height*.24,0),new THREE.Vector3(source.x+(cible-source.x)*.42,-(bottom+height*.06),0),new THREE.Vector3(cible-k*width*.05+Math.sin(i*2.3)*width*.03,-(bottom+height*.22),0),new THREE.Vector3(cible,-fin,0)],false,"centripetal");
        const N=110,geo=new THREE.TubeGeometry(c,N,1.1,4,false),n=geo.attributes.position.count,col=new Float32Array(n*3),t=new THREE.Color(ton);
        for(let v=0;v<n;v++){const u=Math.floor(v/5)/N,a=Math.min(1,u*5)*Math.pow(1-u,1.15)*.9;col.set([t.r*a,t.g*a,t.b*a],v*3);}
        geo.setAttribute("color",new THREE.BufferAttribute(col,3));geo.userData.fin=N;
        const m=new THREE.Mesh(geo,gerbe);journey.add(m);return m;
      });
    };
    let bande=false;
    const resize=()=>{
      width=window.innerWidth;height=window.innerHeight;
      // Passé le héros, il ne reste que la ligne : la toile se réduit à une bande.
      const w=bande?Math.min(width,Math.ceil(Math.max(...anchors.map(a=>docPoint(a).x))+90)):width;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,bande?1.5:1));
      renderer.setSize(w,height);camera.left=0;camera.right=w;camera.top=0;camera.bottom=-height;camera.updateProjectionMatrix();
      signature="";
    };
    const observer=new ResizeObserver(()=>{signature="";});observer.observe(root);
    window.addEventListener("resize",resize);resize();repeindre.current=resize;
    const draw=(now:number)=>{
      if(lastTime && now-lastTime<32) return;
      const dt=Math.min(.05,(now-lastTime)/1000 || 0);lastTime=now;
      if(!reduced.matches) time+=dt;
      const bounds=root.getBoundingClientRect();
      if(bounds.bottom<0 || bounds.top>height || document.hidden){renderer.clear();return;}
      const passe=!!hero && hero.getBoundingClientRect().bottom<-height*.42;
      if(passe!==bande){const garde=signature;bande=passe;resize();signature=garde;}
      rebuild(now);
      journey.position.y=window.scrollY;
      if(curve){
        const start=curve.getPointAt(0),end=curve.getPointAt(1);
        const y=start.y-Math.max(0,-bounds.top)*1.12;
        let lo=0,hi=1;
        if(y>=start.y) hi=0;
        else if(y<=end.y) lo=1;
        else for(let j=0;j<13;j++){const mid=(lo+hi)/2;if(curve.getPointAt(mid).y>y) lo=mid;else hi=mid;}
        const progress=reduced.matches?1:(lo+hi)/2;
        const count=Math.floor(segments*progress);
        tubes.forEach(t=>t.geometry.setDrawRange(0,count*5*6));
        const chute=reduced.matches?1:Math.min(1,.32+Math.max(0,-bounds.top)/(height*.85));
        brins.forEach((b,i)=>b.geometry.setDrawRange(0,Math.floor(110*Math.min(1,chute*(1.25-Math.abs(i-3)*.06)))*4*6));
        head.visible=!reduced.matches; head.position.copy(curve.getPointAt(progress));
        root.dataset.tete=String(Math.round(-curve.getPointAt(progress).y));
        motes.forEach((m,i)=>{
          const p=Math.max(0,progress-(i+1)*.00065);
          m.visible=!reduced.matches; m.position.copy(curve!.getPointAt(p));
          m.position.x+=Math.sin(time*1.8+i*2.4)*(i/24)*9;
          m.position.y+=Math.cos(time*1.4+i)*(i/24)*6;
          m.scale.setScalar(Math.max(.3,1.7-i*.055));
        });
      }
      renderer.render(scene,camera);
    };
    const unsubscribe=subscribeLobbyFrame(draw);
    return()=>{
      repeindre.current=null;unsubscribe();observer.disconnect();window.removeEventListener("resize",resize);
      brins.forEach(b=>b.geometry.dispose());tubeGeos.forEach(g=>g.dispose());resources.forEach(r=>r.dispose());
      renderer.dispose();renderer.domElement.remove();
    };
  },[]);
  // Une discipline validée change la couleur de son faisceau.
  useEffect(()=>{tonsRef.current=tons;repeindre.current?.();},[cle]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={host} className="filament-scene" aria-hidden="true"/>;
}
