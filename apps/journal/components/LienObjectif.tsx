"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { showToast } from "@/lib/toast";

export default function LienObjectif({ id, type, value, objectifs }: {
  id: string; type: "taches" | "taches-recurrentes"; value: string | null; objectifs: { id: string; nom: string }[];
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  async function changer(objectifId: string) {
    setSaving(true);
    try {
      const r = await fetch(`/api/${type}/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ objectifId: objectifId || null }) });
      if (!r.ok) throw new Error();
      showToast("Lien d’objectif mis à jour"); router.refresh();
    } catch { showToast("Impossible de modifier le lien"); }
    finally { setSaving(false); }
  }
  return <label className="dependency-editor"><span>Objectif associé</span>
    <select value={value ?? ""} disabled={saving} onChange={e => changer(e.target.value)}>
      <option value="">Action autonome</option>
      {objectifs.map(o => <option key={o.id} value={o.id}>{o.nom}</option>)}
    </select>
  </label>;
}