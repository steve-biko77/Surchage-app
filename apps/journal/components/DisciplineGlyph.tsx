import { Activity, BookOpen, Brush, Droplets, Flower2, Moon, Music, PenLine, Code2, Compass, Crown, Dumbbell, GraduationCap, Languages, Target, TrendingUp, Wallet, type LucideIcon } from "lucide-react";

const rules:Array<[RegExp,LucideIcon]>=[
  [/trading|bourse|march[eé]|invest/i,TrendingUp],
  [/sport|fitness|muscu|course|courir|sant[eé]/i,Dumbbell],
  [/duolingo|langue|anglais|espagnol/i,Languages],
  [/echecs|[eé]checs|chess/i,Crown],
  [/code|programm|dev/i,Code2],
  [/finance|budget|argent|[eé]pargne/i,Wallet],
  [/cours|sorbonne|[eé]tud|formation/i,GraduationCap],
  [/lecture|livre|lire/i,BookOpen],
  [/m[eé]dit|respir|calme|yoga/i,Flower2],
  [/sommeil|dormir|dodo|coucher/i,Moon],
  [/\beau\b|hydrat/i,Droplets],
  [/musique|guitare|piano|chant/i,Music],
  [/[eé]cri|journal/i,PenLine],
  [/dessin|peint|photo/i,Brush],
  [/discipline|objectif|cap/i,Target],
  [/routine|habitude/i,Activity],
];
export function DisciplineGlyph({name,size=18}:{name:string;size?:number}){
  const Icon=rules.find(([re])=>re.test(name))?.[1] ?? Compass;
  return <Icon size={size} strokeWidth={1.8} aria-hidden="true"/>;
}
export function disciplineColor(value:string){
  return /^#[0-9a-f]{6}$/i.test(value) ? value : "#ffb765";
}
