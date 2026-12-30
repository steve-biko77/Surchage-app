"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { showToast } from "@/lib/toast";
import { COULEURS_DISCIPLINE, LONGUEUR_NOM_MAX } from "@/lib/domain/disciplines";
import { DisciplineGlyph } from "../DisciplineGlyph";

/** Un nom, une couleur : l'icône se devine et l'aperçu s'allume pendant la frappe. */
export function NouvelleDiscipline({ couleursPrises, onCree, onFermer }: {
  couleursPrises: string[]; onCree?: (id: string) => void; onFermer: () => void;
}) {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [couleur, setCouleur] = useState<string>(
    () => COULEURS_DISCIPLINE.find((c) => !couleursPrises.some((p) => p.toLowerCase() === c)) ?? COULEURS_DISCIPLINE[0],
  );
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    if (!nom.trim() || envoi) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const reponse = await fetch("/api/disciplines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nom, couleur }),
      });
      const corps = await reponse.json();
      if (!reponse.ok) { setErreur(corps.error ?? "Création impossible."); return; }
      showToast(`${corps.nom} rejoint ton rituel`);
      onCree?.(corps.id);
      router.refresh();
      onFermer();
    } catch {
      setErreur("Pas enregistré. Vérifie ta connexion et réessaie.");
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <form className="nd" onSubmit={creer} onKeyDown={(e) => { if (e.key === "Escape") onFermer(); }}
      style={{ "--c": couleur } as React.CSSProperties}>
      <div className="nd-ligne">
        <span className="nd-apercu" data-allume={nom.trim().length > 0} aria-hidden="true">
          <span key={couleur}><DisciplineGlyph name={nom} size={18} /></span>
        </span>
        <input autoFocus value={nom} maxLength={LONGUEUR_NOM_MAX} onChange={(e) => { setNom(e.target.value); setErreur(null); }}
          placeholder="Lecture, méditation, guitare…" aria-label="Nom de la discipline" aria-invalid={!!erreur} />
        <button type="button" className="nd-fermer" onClick={onFermer} aria-label="Fermer"><X size={16} /></button>
      </div>
      <div className="nd-ligne">
        <div className="nd-couleurs" role="radiogroup" aria-label="Couleur">
          {COULEURS_DISCIPLINE.map((c, i) => (
            <label key={c} style={{ "--c": c } as React.CSSProperties}>
              <input type="radio" name="couleur" checked={couleur === c} onChange={() => setCouleur(c)} aria-label={`Couleur ${i + 1}`} />
              <span />
            </label>
          ))}
        </div>
        <button type="submit" className="nd-creer" disabled={!nom.trim() || envoi}>{envoi ? "Création…" : "Ajouter"}</button>
      </div>
      {erreur && <p className="nd-erreur" role="alert">{erreur}</p>}
    </form>
  );
}
