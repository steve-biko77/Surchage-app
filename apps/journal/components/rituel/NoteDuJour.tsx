"use client";
import { useState } from "react";

/** Facultatif et après coup : valider ne demande jamais d'écrire. */
export function NoteDuJour({ note, onNoter, onAnnuler }: { note: string | null; onNoter: (note: string) => void; onAnnuler: () => void }) {
  const [texte, setTexte] = useState(note ?? "");
  const [garde, setGarde] = useState(note ?? "");
  function garder() {
    if (texte.trim() === garde.trim()) return;
    setGarde(texte);
    onNoter(texte);
  }
  return (
    <div className="ndj">
      <input value={texte} onChange={(e) => setTexte(e.target.value)} onBlur={garder} maxLength={500}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
        placeholder="Un mot sur la séance ? (facultatif)" aria-label="Note de la séance" />
      {/* mousedown annulé : sinon le blur du champ enregistrerait la note juste avant l'annulation */}
      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onAnnuler}>Annuler</button>
    </div>
  );
}
