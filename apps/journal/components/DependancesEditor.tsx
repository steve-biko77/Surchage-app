"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { showToast } from "@/lib/toast";

export type OptionDependance = { id: string; texte: string };

export default function DependancesEditor({ id, type, options, selection }: {
  id: string;
  type: "taches" | "taches-recurrentes";
  options: OptionDependance[];
  selection: string[];
}) {
  const router = useRouter();
  const [choix, setChoix] = useState(selection);
  const [recherche, setRecherche] = useState("");
  const [enregistrement, setEnregistrement] = useState(false);
  const correspondants = options.filter((option) => option.id !== id && !choix.includes(option.id) && option.texte.toLocaleLowerCase().includes(recherche.toLocaleLowerCase()));
  const disponibles = [...options.filter((option) => choix.includes(option.id)), ...correspondants.slice(0, 25)];

  async function enregistrer() {
    setEnregistrement(true);
    try {
      const response = await fetch(`/api/${type}/${id}/dependances`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prerequis: choix }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Liens non enregistrés.");
      showToast("Prérequis enregistrés");
      router.refresh();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Liens non enregistrés.");
    } finally {
      setEnregistrement(false);
    }
  }

  return (
    <details className="dependency-editor">
      <summary>Prérequis · {selection.length}</summary>
      <p>{type === "taches" ? "Ces tâches doivent être terminées avant cette étape." : "Ces routines précèdent cette étape lorsqu’elles sont prévues le même jour."}</p>
      <input aria-label="Chercher un prérequis" placeholder="Chercher une étape" value={recherche} onChange={(event) => setRecherche(event.target.value)} />
      <div className="dependency-options">
        {disponibles.map((option) => <label key={option.id}>
          <input type="checkbox" checked={choix.includes(option.id)} onChange={(event) => setChoix((prev) => event.target.checked ? [...prev, option.id] : prev.filter((value) => value !== option.id))} />
          <span>{option.texte}</span>
        </label>)}
        {!disponibles.length && <small>Aucune étape correspondante.</small>}
      </div>
      <button type="button" className="btn btn-sm" disabled={enregistrement} onClick={enregistrer}>Enregistrer les liens</button>
    </details>
  );
}
