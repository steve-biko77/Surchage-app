"use client";
import LobbyFilamentScene from "./LobbyFilamentScene";
import { useEffect, useRef, useState, type ReactNode } from "react";

const chapters = [["lobby-hero","Cristal"],["lobby-objectif","Quête"],["lobby-competences","Compétences"],["lobby-missions","Missions"]];
export default function LobbyJourney({ hero, objectif, competences, missions, footer }: {
  hero: ReactNode; objectif: ReactNode; competences: ReactNode; missions: ReactNode; footer: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [active,setActive]=useState(0);
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    const el=root.current;
    if(!el) return;
    let frame=0;
    const update=()=>{
      frame=0;
      const bounds=el.getBoundingClientRect();
      let chapter=0;
      [...el.querySelectorAll<HTMLElement>("[data-journey-pin]")].forEach((pin,i)=>{
        if(pin.getBoundingClientRect().top<window.innerHeight*.48) chapter=i+1;
      });
      setActive(Math.min(chapters.length-1,chapter));setVisible(bounds.top < -100 && bounds.bottom > window.innerHeight*.3);
    };
    const schedule=()=>{if(!frame) frame=requestAnimationFrame(update);};
    window.addEventListener("scroll",schedule,{passive:true});window.addEventListener("resize",schedule);update();
    return()=>{window.removeEventListener("scroll",schedule);window.removeEventListener("resize",schedule);cancelAnimationFrame(frame);};
  },[]);
  function stop(id:string,index:number,title:string,description:string,content:ReactNode){
    return <section id={id} data-print-zone className={"journey-stop journey-stop-"+index} aria-labelledby={"journey-title-"+index}>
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
    <LobbyFilamentScene/>
    {stop("lobby-objectif",1,"Ta quête principale","Le prochain pas de ton objectif.",objectif)}
    {stop("lobby-competences",2,"Arbre des compétences","Chaque action nourrit une branche de ton axe.",competences)}
    {stop("lobby-missions",3,"Missions du jour","Choisis une action disponible selon ton rythme.",missions)}
    <div className="journey-footer" data-print-zone><span className="journey-footer-pin" data-journey-pin aria-hidden="true"/>{footer}</div>
    <nav className="journey-nav" data-visible={visible} inert={!visible} aria-label="Étapes du lobby">
      {chapters.map(([id,label],i)=><a key={id} href={"#"+id} aria-current={active===i?"step":undefined} title={label}><i/><span>{label}</span></a>)}
    </nav>
  </div>;
}
