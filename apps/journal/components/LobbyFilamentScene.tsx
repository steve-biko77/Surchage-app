"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";

/** One spatial scene follows the whole lobby. Coordinates are measured in page pixels. */
export default function LobbyFilamentScene(){
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=host.current,root=el?.closest<HTMLElement>(".journey-world");
    if(!el || !root) return;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});}
    catch{return;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));
    renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(0,1,0,-1,.1,2000);
    camera.position.z=800;
    const journey=new THREE.Group(),atmosphere=new THREE.Group();
    scene.add(journey,atmosphere);
    const resources=new Set<{dispose:()=>void}>();
    const keep=<T extends {dispose:()=>void}>(v:T)=>{resources.add(v);return v;};
    const light=keep(new THREE.MeshBasicMaterial({color:0xb8f7ff,transparent:true,opacity:.94,blending:THREE.AdditiveBlending,depthWrite:false}));
    const bloom=keep(new THREE.MeshBasicMaterial({color:0x36bfff,transparent:true,opacity:.19,blending:THREE.AdditiveBlending,depthWrite:false}));
    const mist=keep(new THREE.MeshBasicMaterial({color:0x3199ff,transparent:true,opacity:.045,blending:THREE.AdditiveBlending,depthWrite:false}));
    const head=new THREE.Group();journey.add(head);
    const ball=keep(new THREE.SphereGeometry(3,10,8));
    head.add(new THREE.Mesh(ball,light));
    const canvas=document.createElement("canvas");canvas.width=canvas.height=64;
    const ctx=canvas.getContext("2d");
    if(ctx){const g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,"#e5ffff");g.addColorStop(.14,"#7ce4ffbb");g.addColorStop(.5,"#29aaff33");g.addColorStop(1,"#168cff00");ctx.fillStyle=g;ctx.fillRect(0,0,64,64);}
    const texture=keep(new THREE.CanvasTexture(canvas));
    const spriteMat=keep(new THREE.SpriteMaterial({map:texture,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
    const halo=new THREE.Sprite(spriteMat);halo.scale.set(48,48,1);head.add(halo);
    const dustGeo=keep(new THREE.SphereGeometry(1,5,4));
    const motes=Array.from({length:24},()=>{const m=new THREE.Mesh(dustGeo,light);journey.add(m);return m;});
    let seed=73;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
    const ambientMat=keep(new THREE.LineBasicMaterial({color:0x52cfff,transparent:true,opacity:.12,blending:THREE.AdditiveBlending,depthWrite:false}));
    const orbitMotes:THREE.Mesh[]=[];
    let width=1,height=1;
    const orbital:THREE.Line[]=[];
    for(let i=0;i<18;i++){
      const points:THREE.Vector3[]=[];
      const phase=rnd()*Math.PI*2;
      for(let j=0;j<=90;j++){
        const t=j/90,angle=phase+t*Math.PI*(1.1+rnd()*.005);
        points.push(new THREE.Vector3(Math.cos(angle)*(120+i*12),Math.sin(angle)*(55+i*5),Math.sin(angle*1.3)*65));
      }
      const line=new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(points)),ambientMat);
      atmosphere.add(line);orbital.push(line);
      const mote=new THREE.Mesh(dustGeo,light);atmosphere.add(mote);orbitMotes.push(mote);
    }
    const dustArray=new Float32Array(240*3);
    const dustGeometry=keep(new THREE.BufferGeometry());
    const dustMaterial=keep(new THREE.PointsMaterial({color:0x87d9ff,size:1.6,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false}));
    dustGeometry.setAttribute("position",new THREE.BufferAttribute(dustArray,3));
    const dust=new THREE.Points(dustGeometry,dustMaterial);atmosphere.add(dust);
    // Each frame is printed in horizontal layers, with depth visible on its sides.
    const wirePoints:number[]=[];
    const edge=(a:number[],b:number[])=>wirePoints.push(...a,...b);
    for(let i=0;i<=24;i++){
      const y=i/24;
      const corners=[[0,y,0],[1,y,0],[1,y,-1],[0,y,-1]];
      for(let j=0;j<4;j++) edge(corners[j],corners[(j+1)%4]);
      if(i<24) for(const [x,z] of [[0,0],[1,0],[1,-1],[0,-1]]) edge([x,y,z],[x,(i+1)/24,z]);
    }
    const wireGeo=keep(new THREE.BufferGeometry());
    wireGeo.setAttribute("position",new THREE.Float32BufferAttribute(wirePoints,3));
    const scanGeo=keep(new THREE.BufferGeometry());
    scanGeo.setAttribute("position",new THREE.Float32BufferAttribute([
      0,0,0,1,0,0, 1,0,0,1,0,-1, 1,0,-1,0,0,-1, 0,0,-1,0,0,0
    ],3));
    const boxes: {node:THREE.LineSegments;mat:THREE.LineBasicMaterial;scan:THREE.LineSegments;scanMat:THREE.LineBasicMaterial;target:HTMLElement}[]=[];
    root.querySelectorAll<HTMLElement>(".lobby-main-quest,.lobby-skill-panel,.lobby-stats,.lobby-missions-panel,.lobby-layout > * > .lobby-panel").forEach(target=>{
      const mat=keep(new THREE.LineBasicMaterial({color:0x71d9ff,transparent:true,opacity:.14,blending:THREE.AdditiveBlending,depthWrite:false}));
      const node=new THREE.LineSegments(keep(wireGeo.clone()),mat);journey.add(node);
      const scanMat=keep(new THREE.LineBasicMaterial({color:0xb5f5ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
      const scan=new THREE.LineSegments(scanGeo,scanMat);journey.add(scan);
      boxes.push({node,mat,scan,scanMat,target});
    });
    let tubes:THREE.Mesh[]=[],curve:THREE.CatmullRomCurve3|null=null,segments=320;
    const tubeGeos:THREE.BufferGeometry[]=[];
    let signature="",frame=0,lastBuild=0,lastTime=0,time=0;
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
      nextCurve.arcLengthDivisions=800;nextCurve.updateArcLengths();curve=nextCurve;
      tubes.forEach(t=>journey.remove(t));tubeGeos.forEach(g=>g.dispose());tubeGeos.length=0;
      tubes=[1.15,4,10].map((radius,i)=>{
        const geo=new THREE.TubeGeometry(nextCurve,segments,radius,5,false);tubeGeos.push(geo);
        const mesh=new THREE.Mesh(geo,[light,bloom,mist][i]);journey.add(mesh);return mesh;
      });
    };
    const resize=()=>{
      width=window.innerWidth;height=window.innerHeight;
      renderer.setSize(width,height);camera.left=0;camera.right=width;camera.top=0;camera.bottom=-height;camera.updateProjectionMatrix();
      signature="";
      for(let i=0;i<240;i++){dustArray[i*3]=rnd()*width;dustArray[i*3+1]=-rnd()*height;dustArray[i*3+2]=-rnd()*100;}
      dustGeometry.attributes.position.needsUpdate=true;
    };
    const observer=new ResizeObserver(()=>{signature="";});observer.observe(root);
    window.addEventListener("resize",resize);resize();
    const draw=(now:number)=>{
      frame=requestAnimationFrame(draw);
      if(lastTime && now-lastTime<32) return;
      const dt=Math.min(.05,(now-lastTime)/1000 || 0);lastTime=now;
      if(!reduced.matches) time+=dt;
      const bounds=root.getBoundingClientRect();
      if(bounds.bottom<0 || bounds.top>height || document.hidden){renderer.clear();return;}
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
        head.visible=!reduced.matches; head.position.copy(curve.getPointAt(progress));
        motes.forEach((m,i)=>{
          const p=Math.max(0,progress-(i+1)*.00065);
          m.visible=!reduced.matches; m.position.copy(curve!.getPointAt(p));
          m.position.x+=Math.sin(time*1.8+i*2.4)*(i/24)*9;
          m.position.y+=Math.cos(time*1.4+i)*(i/24)*6;
          m.scale.setScalar(Math.max(.3,1.7-i*.055));
        });
      }
      boxes.forEach(({node,mat,scan,scanMat,target})=>{
        const r=target.getBoundingClientRect();
        const p=reduced.matches?1:Math.max(0,Math.min(1,(height*.96-r.top)/Math.min(Math.max(100,r.height),height*.65)));
        node.visible=p>0 && p<1 && r.bottom>0 && r.top<height;
        if(node.visible){
          node.position.set(r.left,-(r.bottom+window.scrollY),0);
          node.scale.set(r.width,r.height,12);
          node.geometry.setDrawRange(0,Math.min(392,Math.floor(p*24)*16+8));
          mat.opacity=.32*(1-p)+.045;
        }
        scan.visible=node.visible;
        if(scan.visible){
          scan.position.set(r.left,-(r.bottom+window.scrollY)+p*r.height,0);
          scan.scale.set(r.width,1,18);
          scanMat.opacity=Math.sin(p*Math.PI)*.8;
        }
        target.style.setProperty("--print-progress",String(p));
      });
      // Keep box draw ranges independent even though they share the same vertices.
      atmosphere.position.set(width*.68,-height*.42,0);
      atmosphere.rotation.z=Math.sin(time*.06)*.06;
      orbital.forEach((line,i)=>{
        line.rotation.z=time*(.008+i*.0007)*(i%2?1:-1);
        const attr=line.geometry.getAttribute("position");
        const n=Math.floor(((time*.045+i*.053)%1)*(attr.count-1));
        orbitMotes[i].position.fromBufferAttribute(attr,n).applyEuler(line.rotation);
        orbitMotes[i].scale.setScalar(1.4);
      });
      // Dust stays in screen space while the orbital paths drift.
      dust.position.set(-width*.68,height*.42,0);
      renderer.render(scene,camera);
    };
    frame=requestAnimationFrame(draw);
    return()=>{
      cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener("resize",resize);
      tubeGeos.forEach(g=>g.dispose());resources.forEach(r=>r.dispose());
      root.querySelectorAll<HTMLElement>("[style*='--print-progress']").forEach(t=>t.style.removeProperty("--print-progress"));
      renderer.dispose();renderer.domElement.remove();
    };
  },[]);
  return <div ref={host} className="filament-scene" aria-hidden="true"/>;
}
