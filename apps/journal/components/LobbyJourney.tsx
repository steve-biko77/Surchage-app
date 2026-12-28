"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

const chapitres = [
  { id: "lobby-hero", nom: "Lobby" },
  { id: "lobby-objectif", nom: "Quête" },
  { id: "lobby-competences", nom: "Compétences" },
  { id: "lobby-missions", nom: "Missions" },
  { id: "lobby-associations", nom: "Liens" },
];

export default function LobbyJourney({ hero, objectif, competences, missions, associations }: {
  hero: ReactNode; objectif: ReactNode; competences: ReactNode; missions: ReactNode; associations: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const path = useRef<SVGPathElement>(null);
  const glow = useRef<SVGPathElement>(null);
  const pulse = useRef<SVGGElement>(null);
  const [geometry, setGeometry] = useState({ d: "", height: 1, width: 1, length: 1 });
  const [active, setActive] = useState(0);
  const [navVisible, setNavVisible] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const bounds = el.getBoundingClientRect();
      const anchors = [...el.querySelectorAll<HTMLElement>("[data-journey-pin]")];
      setNavVisible(bounds.top < -100 && bounds.bottom > window.innerHeight * .3);
      let current = 0;
      anchors.forEach((a, i) => { if (a.getBoundingClientRect().top <= window.innerHeight * .42) current = i+1; });
      setActive(Math.min(chapitres.length-1, current));
      const p = path.current;
      if (!p || !geometry.d) return;
      const length = p.getTotalLength();
      const y = window.innerHeight * .48 - bounds.top;
      let low = 0, high = length;
      for (let i=0; i<15; i++) {
        const mid = (low+high)/2;
        if (p.getPointAtLength(mid).y < y) low = mid; else high = mid;
      }
      const distance = Math.max(0, Math.min(length, (low+high)/2));
      if (glow.current) glow.current.style.strokeDashoffset = String(length-distance);
      const pt = p.getPointAtLength(distance);
      pulse.current?.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
      el.style.setProperty("--journey-progress", String(distance/Math.max(1,length)));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const measure = () => {
      const b = el.getBoundingClientRect();
      const pins = [...el.querySelectorAll<HTMLElement>("[data-journey-pin]")];
      if (!pins.length) return;
      const points = pins.map(pin => { const r = pin.getBoundingClientRect(); return { x:r.left+r.width/2-b.left, y:r.top+r.height/2-b.top }; });
      let x = b.width * (b.width < 641 ? .5 : .69);
      let y = (el.querySelector("#lobby-hero")?.getBoundingClientRect().bottom ?? b.top) - b.top - 8;
      let d = `M ${x} ${y}`;
      for (const pt of points) {
        const dy = Math.max(20, pt.y-y);
        d += ` C ${x} ${y+dy*.48}, ${pt.x} ${pt.y-dy*.48}, ${pt.x} ${pt.y}`;
        x=pt.x; y=pt.y;
      }
      setGeometry({ d, height:b.height, width:b.width, length:1 });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("scroll", schedule, { passive:true });
    window.addEventListener("resize", measure);
    measure(); schedule();
    return () => { observer.disconnect(); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", measure); cancelAnimationFrame(frame); };
  }, [geometry.d]);
  useEffect(() => {
    if (!path.current || !glow.current || !geometry.d) return;
    const length = path.current.getTotalLength();
    glow.current.style.strokeDasharray = String(length);
    const event = new Event("scroll");
    window.dispatchEvent(event);
  }, [geometry.d]);
  function stop(id: string, index: number, title: string, description: string, content: ReactNode) {
    return <section id={id} className={`journey-stop journey-stop-${index}`} aria-labelledby={`journey-title-${index}`}>
      <span className="journey-pin" data-journey-pin aria-hidden="true">{String(index).padStart(2,"0")}</span>
      <div className="journey-stop-inner">
        <header className="journey-heading"><span>CHAPITRE {String(index).padStart(2,"0")}</span>
          <h2 id={`journey-title-${index}`}>{title}</h2><p>{description}</p></header>
        <div className="journey-content">{content}</div>
      </div>
    </section>;
  }
  return <div ref={root} className="journey-world">
    <div id="lobby-hero" className="journey-hero">{hero}</div>
    <svg className="journey-axis" viewBox={`0 0 ${geometry.width} ${geometry.height}`} preserveAspectRatio="none" aria-hidden="true">
      <path ref={path} d={geometry.d} className="journey-axis-base" />
      <path ref={glow} d={geometry.d} className="journey-axis-light" />
      <g ref={pulse} className="journey-pulse"><circle r="10"/><circle r="3.5"/></g>
    </svg>
    {stop("lobby-objectif",1,"Ta quête principale","Le cap que tes actions contribuent à atteindre.",objectif)}
    {stop("lobby-competences",2,"Carte des compétences","Explore les branches de ton axe et les parcours associés.",competences)}
    {stop("lobby-missions",3,"Missions du jour","Retrouve les actions disponibles et celles qui attendent une étape.",missions)}
    {stop("lobby-associations",4,"Carte des associations","Repère les liens entre tes objectifs, tâches et routines.",associations)}
    <nav className="journey-nav" data-visible={navVisible} inert={!navVisible} aria-label="Étapes du lobby">
      {chapitres.map((c,i) => <a key={c.id} href={`#${c.id}`} aria-current={active===i ? "step" : undefined} title={c.nom}>
        <i/><span>{c.nom}</span></a>)}
    </nav>
  </div>;
}