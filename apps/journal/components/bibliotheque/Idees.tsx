"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Pencil, Trash2 } from "lucide-react";
import type { IdeeNote } from "@/lib/domain/bibliotheque";
import { titreIdee } from "@/lib/domain/idees";
import { showToast } from "@/lib/toast";
import { ouvrirAgent } from "../agent/ouvrir";

async function appel(url: string, method: string, corps?: unknown) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: corps ? JSON.stringify(corps) : undefined });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.error ?? "Pas enregistré. Vérifie ta connexion et réessaie.");
  return json;
}
const jour = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

export default function Idees({ idees, aujourdHui }: { idees: IdeeNote[]; aujourdHui: string }) {
  const router = useRouter(), champ = useRef<HTMLTextAreaElement>(null);
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [edition, setEdition] = useState<{ id: string; texte: string } | null>(null);
  const [aSupprimer, setASupprimer] = useState<string | null>(null);
  const [occupee, setOccupee] = useState<string | null>(null);
  const [neuve, setNeuve] = useState<string | null>(null);

  async function faire(id: string, action: () => Promise<string>) {
    if (occupee) return; setOccupee(id);
    try { showToast(await action()); router.refresh(); } catch (e) { showToast((e as Error).message); } finally { setOccupee(null); }
  }
  async function garder(e?: React.FormEvent) {
    e?.preventDefault();
    if (!texte.trim() || envoi) return; setEnvoi(true);
    // Le texte ne quitte le champ qu'une fois enregistré : une panne ne fait rien perdre.
    try { const i = await appel("/api/idees", "POST", { texte }); setTexte(""); setNeuve(i.id); router.refresh(); champ.current?.focus(); }
    catch (err) { showToast((err as Error).message); } finally { setEnvoi(false); }
  }
  const lancer = (i: IdeeNote) => faire(i.id, async () => {
    await appel("/api/taches", "POST", { date: aujourdHui, texte: titreIdee(i.texte) });
    await appel(`/api/idees/${i.id}`, "PATCH", { lanceeLe: aujourdHui });
    return "Ajoutée à ta journée";
  });

  return (
    <section className="idees" aria-label="Idées">
      <form className="idees-saisie" onSubmit={garder}>
        <textarea ref={champ} value={texte} rows={3} maxLength={4000} onChange={(e) => setTexte(e.target.value)} placeholder="Une idée, avant qu’elle ne s’envole" aria-label="Nouvelle idée"
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void garder(); }} />
        <div><small>La première ligne sert de titre.</small><button type="button" className="agent-lien" disabled={!texte.trim()} onClick={() => ouvrirAgent(texte.trim())}>Trouver les tâches</button><button className="btn btn-primary" disabled={!texte.trim() || envoi}>{envoi ? "Un instant…" : "Garder l’idée"}</button></div>
      </form>
      {!idees.length && <p className="idees-vide"><b>Aucune idée pour l’instant.</b> Écris-en une au-dessus. Elle rejoint le livre orange de ta bibliothèque, et tu pourras en faire une tâche quand tu voudras.</p>}
      <ul className="idees-liste">
        {idees.map((i) => {
          const [titre, ...reste] = i.texte.split("\n"), suite = reste.join("\n").trim();
          return (
            <li key={i.id} data-neuve={i.id === neuve || undefined} data-lancee={!!i.lanceeLe} aria-busy={occupee === i.id}>
              {edition?.id === i.id ? (
                <form onSubmit={(e) => { e.preventDefault(); void faire(i.id, async () => { await appel(`/api/idees/${i.id}`, "PATCH", { texte: edition.texte }); setEdition(null); return "Idée modifiée"; }); }}>
                  <textarea autoFocus rows={5} maxLength={4000} value={edition.texte} onChange={(e) => setEdition({ id: i.id, texte: e.target.value })} aria-label="Modifier l’idée" />
                  <div className="idees-actions"><button className="btn btn-primary btn-sm" disabled={!edition.texte.trim()}>Enregistrer</button><button type="button" className="btn btn-sm" onClick={() => setEdition(null)}>Annuler</button></div>
                </form>
              ) : (
                <>
                  <h3>{titre}</h3>
                  {suite && <p>{suite}</p>}
                  <div className="idees-actions">
                    <time dateTime={i.date}>{jour(i.date)}</time>
                    {aSupprimer === i.id ? (
                      <><span>La supprimer pour de bon ?</span><button type="button" className="btn btn-sm" onClick={() => void faire(i.id, async () => { await appel(`/api/idees/${i.id}`, "DELETE"); return "Idée supprimée"; })}>Supprimer</button><button type="button" className="btn btn-sm" onClick={() => setASupprimer(null)}>Garder</button></>
                    ) : (
                      <>{i.lanceeLe ? <span className="idees-lancee"><Check size={14} /> Lancée le {jour(i.lanceeLe)}</span> : <button type="button" className="idees-lancer" onClick={() => void lancer(i)}>En faire une tâche <ArrowRight size={14} /></button>}
                        <button type="button" className="idees-icone" aria-label={`Modifier « ${titre} »`} onClick={() => setEdition({ id: i.id, texte: i.texte })}><Pencil size={15} /></button>
                        <button type="button" className="idees-icone" aria-label={`Supprimer « ${titre} »`} onClick={() => setASupprimer(i.id)}><Trash2 size={15} /></button></>
                    )}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
