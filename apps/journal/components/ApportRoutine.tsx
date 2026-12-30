"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { showToast } from "@/lib/toast";
import { libelleApport, uniteApport, type ObjectifApport } from "@/lib/domain/apport";

/** La quantité que verse une routine à son objectif quand on la coche. */
export default function ApportRoutine({ id, value, objectif }: { id: string; value: number | null; objectif: ObjectifApport }) {
  const router = useRouter();
  const connu = value === null ? "" : String(value).replace(".", ",");
  const [saisie, setSaisie] = useState(connu);
  const [saving, setSaving] = useState(false);
  async function enregistrer(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      const r = await fetch(`/api/taches-recurrentes/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apport: saisie.trim() || null }) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error);
      showToast(data.apport ? `Chaque coche : ${libelleApport(objectif, data.apport)}` : "Cette routine ne fait plus avancer l’objectif");
      router.refresh();
    } catch (error) { showToast(error instanceof Error && error.message ? error.message : "Impossible d’enregistrer"); }
    finally { setSaving(false); }
  }
  return <form className="apport" onSubmit={enregistrer}>
    <label htmlFor={`apport-${id}`}>À chaque coche, ça avance de</label>
    <span className="apport-saisie"><input id={`apport-${id}`} inputMode="decimal" placeholder="0" value={saisie} onChange={(e) => setSaisie(e.target.value)} /><i>{uniteApport(objectif)}</i>
      {saisie.trim() !== connu && <button type="submit" className="btn btn-sm" disabled={saving}>{saving ? "…" : "Enregistrer"}</button>}</span>
  </form>;
}
