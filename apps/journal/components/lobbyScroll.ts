"use client";
import Lenis from "lenis";

type Frame = (time:number)=>void;
const listeners=new Set<Frame>();
let raf=0;
let scroller:Lenis|null=null;
let preference:MediaQueryList|null=null;
function configure(){
  scroller?.destroy();scroller=null;
  if(!preference?.matches){
    scroller=new Lenis({lerp:.09,smoothWheel:true,syncTouch:false,anchors:true,wheelMultiplier:.9});
  }
}
function tick(time:number){
  scroller?.raf(time);
  listeners.forEach(fn=>fn(time));
  raf=requestAnimationFrame(tick);
}
/** One scroll clock for the lobby. Touch and reduced-motion navigation stay native. */
export function subscribeLobbyFrame(fn:Frame){
  if(!listeners.size){
    preference=window.matchMedia("(prefers-reduced-motion: reduce)");
    configure();preference.addEventListener("change",configure);
    raf=requestAnimationFrame(tick);
  }
  listeners.add(fn);
  return ()=>{
    listeners.delete(fn);
    if(!listeners.size){
      cancelAnimationFrame(raf);raf=0;scroller?.destroy();scroller=null;
      preference?.removeEventListener("change",configure);preference=null;
    }
  };
}
