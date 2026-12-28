"use client";

import { Compass, ListChecks, Network, CalendarDays } from "lucide-react";

const destinations = [
  { id: "lobby-objectif", nom: "Objectif", icon: Compass },
  { id: "lobby-missions", nom: "Missions", icon: ListChecks },
  { id: "lobby-competences", nom: "Compétences", icon: Network },
  { id: "lobby-agenda", nom: "Agenda", icon: CalendarDays },
];

export default function LobbyNavigation() {
  return <nav className="lobby-destinations" aria-label="Zones du lobby">
    {destinations.map(({ id, nom, icon: Icon }) => <a key={id} href={`#${id}`} onClick={() => {
      const cible = document.getElementById(id);
      if (cible instanceof HTMLDetailsElement) cible.open = true;
    }}><Icon size={16} aria-hidden="true" /><span>{nom}</span></a>)}
  </nav>;
}
