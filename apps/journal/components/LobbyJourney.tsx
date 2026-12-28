"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

const chapters = [["lobby-hero","Cristal"],["lobby-objectif","Quête"],["lobby-competences","Compétences"],["lobby-missions","Missions"]];
export default function LobbyJourney({ hero, objectif, competences, missions }: {
  hero: ReactNode; objectif: ReactNode; competences: ReactNode; missions: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const route = useRef<SVGPathElement>(null);
  const trail = useRef<SVGPathElement>(null);
  const sparks = useRef<SVGGElement>(null);
  const [geometry,setGeometry] = useState({d:"",width:1,height:1});
  const [active,setActive] = useState(0);
  const [visible,setVisible] = useState(false);
  useEffect(() => {
    const el=root.current;
    if (!el) return;
    let frame=0,current=0,length=0,lastPath="";
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
    const render=() => {
      frame=0;
      const p=route.current,t=trail.current,g=sparks.current;
      if (!p || !t || !g || !p.getAttribute("d")) return;
      if (lastPath !== p.getAttribute("d")) {
        lastPath=p.getAttribute("d") ?? ""; length=p.getTotalLength();
        t.style.strokeDasharray=String(length); current=Math.min(current,length);
      }
      const bounds=el.getBoundingClientRect();
      let chapter=0;
      [...el.querySelectorAll<HTMLElement>("[data-journey-pin]")].forEach((pin,i) => {
        if (pin.getBoundingClientRect().top < window.innerHeight*.48) chapter=i+1;
        const section=pin.closest<HTMLElement>(".journey-stop");
        if (section) {
          const r=section.getBoundingClientRect();
          section.style.setProperty("--scene-progress",String(Math.max(0,Math.min(1,(window.innerHeight-r.top)/(r.height+window.innerHeight)))));
        }
      });
      setActive(chapter); setVisible(bounds.top < -100 && bounds.bottom > window.innerHeight*.3);
      const y=p.getPointAtLength(0).y + Math.max(0,-bounds.top)*1.12;
      let lo=0,hi=length,target=0;
      if (y >= p.getPointAtLength(length).y) target=length;
      else if (y > p.getPointAtLength(0).y) {
        for(let i=0;i<16;i++){const mid=(lo+hi)/2;if(p.getPointAtLength(mid).y<y) lo=mid; else hi=mid;}
        target=(lo+hi)/2;
      }
      current=reduced.matches ? target : current+(target-current)*.19;
      if(Math.abs(target-current)<.3) current=target;
      const tail=Math.min(190,current);
      t.style.strokeDasharray=tail+" "+(length+1);
      t.style.strokeDashoffset=String(tail-current);
      const pt=p.getPointAtLength(current);
      g.setAttribute("transform","translate("+pt.x+" "+pt.y+")");
      el.style.setProperty("--journey-progress",String(current/Math.max(1,length)));
      if(current!==target) frame=requestAnimationFrame(render);
    };
    const schedule=()=>{if(!frame) frame=requestAnimationFrame(render);};
    const measure=()=>{
      const b=el.getBoundingClientRect(),origin=el.querySelector<HTMLElement>("[data-crystal-origin]");
      const pins=[...el.querySelectorAll<HTMLElement>("[data-journey-pin]")],hero=el.querySelector("#lobby-hero");
      if(!origin || !pins.length || !hero) return;
      const r=origin.getBoundingClientRect(),h=hero.getBoundingClientRect();
      let x=r.left+r.width/2-b.left,y=r.top+r.height/2-b.top;
      let d="M "+x+" "+y;
      const groundY=Math.max(y+1,h.bottom-b.top-12),pr=pins[0].getBoundingClientRect();
      const railX=pr.left+pr.width/2-b.left,dy=groundY-y;
      if(b.width<641){
        const edge=b.width-8,sceneBottom=(origin.closest(".world-scene")?.getBoundingClientRect().bottom ?? r.bottom)-b.top-8;
        d+=" Q "+edge+" "+y+", "+edge+" "+Math.max(y+1,sceneBottom);
        d+=" L "+edge+" "+(groundY-8);
        x=edge;
      } else {
        d+=" C "+x+" "+(y+dy*.75)+", "+x+" "+(groundY-8)+", "+x+" "+(groundY-8);
      }
      d+=" Q "+((x+railX)/2)+" "+(groundY-4)+" "+railX+" "+groundY;
      x=railX;y=groundY;
      for(const pin of pins){
        const r=pin.getBoundingClientRect(),nx=r.left+r.width/2-b.left,ny=r.top+r.height/2-b.top;
        const dy=Math.max(1,ny-y),bend=Math.min(36,b.width*.025);
        d+=" C "+(x+bend)+" "+(y+dy*.28)+", "+(nx-bend)+" "+(ny-dy*.3)+", "+nx+" "+ny;
        x=nx;y=ny;
      }
      setGeometry(old=>old.d===d && old.width===b.width && old.height===b.height ? old : {d,width:b.width,height:b.height});
      schedule();
    };
    const observer=new ResizeObserver(measure); observer.observe(el);
    const origin=el.querySelector("[data-crystal-origin]"); if(origin) observer.observe(origin);
    window.addEventListener("scroll",schedule,{passive:true});window.addEventListener("resize",measure);measure();
    return()=>{observer.disconnect();window.removeEventListener("scroll",schedule);window.removeEventListener("resize",measure);cancelAnimationFrame(frame);};
  },[]);
  useEffect(()=>{if(geometry.d) window.dispatchEvent(new Event("scroll"));},[geometry.d]);
  function stop(id:string,index:number,title:string,description:string,content:ReactNode){
    return <section id={id} className={"journey-stop journey-stop-"+index} aria-labelledby={"journey-title-"+index}>
      <div className="journey-ground" aria-hidden="true"/>
      <span className="journey-pin" data-journey-pin aria-hidden="true"><i/></span>
      <div className="journey-stop-inner">
        <header className="journey-heading"><span>CHAPITRE {String(index).padStart(2,"0")}</span><h2 id={"journey-title-"+index}>{title}</h2><p>{description}</p></header>
        <div className="journey-content">{content}</div>
      </div>
    </section>;
  }
  return <div ref={root} className="journey-world">
    <div id="lobby-hero" className="journey-hero">{hero}</div>
    <svg className="journey-axis" viewBox={"0 0 "+geometry.width+" "+geometry.height} preserveAspectRatio="none" aria-hidden="true">
      <path ref={route} d={geometry.d} className="journey-axis-base"/>
      <path ref={trail} d={geometry.d} className="journey-axis-light"/>
      <g ref={sparks} className="journey-pulse"><circle r="19"/><circle r="8"/><circle r="3.5"/></g>
    </svg>
    {stop("lobby-objectif",1,"Ta quête principale","Le prochain pas de ton objectif.",objectif)}
    {stop("lobby-competences",2,"Arbre des compétences","Chaque action nourrit une branche de ton axe.",competences)}
    {stop("lobby-missions",3,"Missions du jour","Choisis une action disponible selon ton rythme.",missions)}
    <nav className="journey-nav" data-visible={visible} inert={!visible} aria-label="Étapes du lobby">
      {chapters.map(([id,label],i)=><a key={id} href={"#"+id} aria-current={active===i?"step":undefined} title={label}><i/><span>{label}</span></a>)}
    </nav>
  </div>;
}
