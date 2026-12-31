"use client";
import { ouvrirAgent } from "./ouvrir";
export default function BoutonAgent({ texte, children, className }: { texte?: string; children: React.ReactNode; className?: string }) {
  return <button type="button" className={className} onClick={() => ouvrirAgent(texte)}>{children}</button>;
}
