"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { showToast } from "@/lib/toast";

type Suivi = { id: string; fait: boolean; serie: number };

/**
 * Validation optimiste : la lumière répond au doigt, le serveur confirme
 * derrière. En cas d'échec l'orbe s'éteint et on le dit, jamais en silence.
 */
export function useRituel(disciplines: Suivi[]) {
  const router = useRouter();
  const [local, setLocal] = useState<Record<string, boolean>>({});
  const [eclats, setEclats] = useState<Record<string, number>>({});
  const [panne, setPanne] = useState(false);
  const enVol = useRef(new Set<string>());

  // Dès que le serveur renvoie l'état attendu, la version locale ne sert plus.
  useEffect(() => {
    setLocal((avant) => {
      const reste = Object.entries(avant).filter(([id, fait]) => disciplines.some((d) => d.id === id && d.fait !== fait));
      return reste.length === Object.keys(avant).length ? avant : Object.fromEntries(reste);
    });
  }, [disciplines]);

  function etat(d: Suivi) {
    const fait = local[d.id] ?? d.fait;
    return { fait, serie: Math.max(0, d.serie + (fait === d.fait ? 0 : fait ? 1 : -1)), eclat: eclats[d.id] ?? 0 };
  }

  async function envoyer(id: string, corps: { fait: boolean; note?: string }): Promise<boolean> {
    try {
      const reponse = await fetch(`/api/disciplines/${id}/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      if (!reponse.ok) throw new Error();
      router.refresh();
      return true;
    } catch {
      showToast("Pas enregistré. Vérifie ta connexion et réessaie.");
      return false;
    }
  }

  /** Renvoie vrai si la demande est partie (faux si une autre est déjà en vol). */
  function definir(d: Suivi, fait: boolean): boolean {
    if (enVol.current.has(d.id) || etat(d).fait === fait) return false;
    enVol.current.add(d.id);
    setLocal((avant) => ({ ...avant, [d.id]: fait }));
    setPanne(false);
    if (fait) {
      setEclats((avant) => ({ ...avant, [d.id]: (avant[d.id] ?? 0) + 1 }));
      navigator.vibrate?.(14);
    }
    void envoyer(d.id, { fait }).then((ok) => {
      enVol.current.delete(d.id);
      setPanne(!ok);
      if (!ok) setLocal((avant) => { const { [d.id]: _, ...reste } = avant; return reste; });
    });
    return true;
  }

  async function noter(id: string, note: string) {
    if (await envoyer(id, { fait: true, note })) showToast(note.trim() ? "Note gardée" : "Note effacée");
  }

  return { etat, definir, noter, panne };
}
