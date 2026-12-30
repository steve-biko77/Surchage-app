"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { showToast } from "@/lib/toast";
import Segmented from "./Segmented";
import { IconRepeat, IconPlus, IconX, IconClock } from "./icons";
import DependancesEditor from "./DependancesEditor";
import LienObjectif from "./LienObjectif";
import ApportRoutine from "./ApportRoutine";
import { libelleApport, uniteApport, type ObjectifApport } from "@/lib/domain/apport";
import type { LienDependance } from "@/lib/domain/dependances";

type Frequence = "journaliere" | "hebdomadaire";

type TacheRecurrente = {
  id: string;
  texte: string;
  frequence: Frequence;
  joursSemaine: number[];
  heure: string | null;
  objectifId: string | null;
  disciplineId: string | null;
  actif: boolean;
  apport: number | null;
};

const JOURS = [
  { valeur: 1, label: "L" },
  { valeur: 2, label: "M" },
  { valeur: 3, label: "M" },
  { valeur: 4, label: "J" },
  { valeur: 5, label: "V" },
  { valeur: 6, label: "S" },
  { valeur: 7, label: "D" },
];

function describeFrequence(m: TacheRecurrente): string {
  if (m.frequence === "journaliere") return "Tous les jours";
  const labels = m.joursSemaine
    .slice()
    .sort((a, b) => a - b)
    .map((j) => JOURS.find((jr) => jr.valeur === j)?.label ?? j);
  return `Chaque ${labels.join(", ")}`;
}

type ObjectifOption = ObjectifApport & { id: string; nom: string; discipline: string | null };
type DisciplineOption = { id: string; nom: string; icone: string };

export default function RecurrentesClient({ initialObjectifId = "", initialModeles, objectifs, disciplines, dependances }: { initialObjectifId?: string; initialModeles: TacheRecurrente[]; objectifs: ObjectifOption[]; disciplines: DisciplineOption[]; dependances: LienDependance[] }) {
  const router = useRouter();
  const [texte, setTexte] = useState("");
  const [frequence, setFrequence] = useState<Frequence>("journaliere");
  const [joursSemaine, setJoursSemaine] = useState<number[]>([]);
  const [heure, setHeure] = useState("");
  const [objectifId, setObjectifId] = useState(initialObjectifId);
  const [disciplineId, setDisciplineId] = useState("");
  const [apport, setApport] = useState("");
  const [saving, setSaving] = useState(false);
  const objectifDe = (id: string | null) => objectifs.find((o) => o.id === id);
  const objectifChoisi = objectifDe(objectifId);

  function toggleJour(j: number) {
    setJoursSemaine((prev) => (prev.includes(j) ? prev.filter((x) => x !== j) : [...prev, j]));
  }

  async function creer() {
    if (!texte) {
      showToast("Décris la tâche");
      return;
    }
    if (frequence === "hebdomadaire" && joursSemaine.length === 0) {
      showToast("Choisis au moins un jour");
      return;
    }

    setSaving(true);
    await fetch("/api/taches-recurrentes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        texte,
        frequence,
        joursSemaine: frequence === "hebdomadaire" ? joursSemaine : [],
        heure: heure || null,
        objectifId: objectifId || null,
        disciplineId: disciplineId || null,
        apport: objectifId ? apport : null,
      }),
    });
    setTexte("");
    setFrequence("journaliere");
    setJoursSemaine([]);
    setHeure("");
    setObjectifId("");
    setApport("");
    setDisciplineId("");
    setSaving(false);
    showToast("Tâche récurrente créée");
    router.refresh();
  }

  async function basculerActif(id: string) {
    await fetch(`/api/taches-recurrentes/${id}/toggle`, { method: "POST" });
    router.refresh();
  }

  async function supprimer(id: string) {
    await fetch(`/api/taches-recurrentes/${id}`, { method: "DELETE" });
    router.refresh();
  }

  async function lierDiscipline(id: string, value: string) {
    const response = await fetch(`/api/taches-recurrentes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ disciplineId: value || null }),
    });
    if (!response.ok) {
      showToast("Impossible de lier cette discipline");
      return;
    }
    showToast("Discipline liée aux occurrences de cette routine");
    router.refresh();
  }

  const actives = initialModeles.filter((m) => m.actif).length;

  return (
    <div className="grid g-main">
      <section className="panel panel-pad-lg spot">
        <div className="panel-head">
          <div className="chip violet">
            <IconRepeat />
          </div>
          <div className="ph-text">
            <h2>Modèles récurrents</h2>
            <p>
              {initialModeles.length === 0
                ? "Aucun modèle"
                : `${actives} actif${actives > 1 ? "s" : ""} sur ${initialModeles.length}`}
            </p>
          </div>
        </div>

        {initialModeles.length === 0 ? (
          <div className="empty">
            <IconRepeat />
            Les tâches récurrentes se posent toutes seules sur ta journée. Crée la première à droite.
          </div>
        ) : (
          <div className="grid g-2">
            {initialModeles.map((m) => { const cap = objectifDe(m.objectifId); return (
              <div className="obj-card" key={m.id} style={{ opacity: m.actif ? 1 : 0.6 }}>
                <div className="obj-top">
                  <div style={{ minWidth: 0 }}>
                    <div className="obj-name">{m.texte}</div>
                    <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                      <span className={`tag ${m.frequence === "hebdomadaire" ? "" : "brand"}`}>
                        {describeFrequence(m)}
                      </span>
                      {m.heure && (
                        <span className="tag">
                          <IconClock style={{ width: 11, height: 11 }} />
                          {m.heure}
                        </span>
                      )}
                      {m.objectifId && objectifs.find((objectif) => objectif.id === m.objectifId) && (
                        <span className="tag">
                          {objectifs.find((objectif) => objectif.id === m.objectifId)?.discipline ?? "Objectif"}
                        </span>
                      )}
                      {cap && m.apport && <span className="tag brand">{libelleApport(cap, m.apport)}</span>}
                      {m.disciplineId && <span className="tag brand">{disciplines.find((discipline) => discipline.id === m.disciplineId)?.nom ?? "Discipline"}</span>}
                    </div>
                  </div>
                  <button className="del" style={{ opacity: 1 }} onClick={() => supprimer(m.id)} aria-label="Supprimer le modèle">
                    <IconX />
                  </button>
                </div>

                <div style={{ marginTop: 12 }}>
                  <LienObjectif id={m.id} type="taches-recurrentes" value={m.objectifId} objectifs={objectifs} />
                  {cap && <ApportRoutine key={`${cap.id}-${m.apport}`} id={m.id} value={m.apport} objectif={cap} />}
                  <DependancesEditor id={m.id} type="taches-recurrentes" options={initialModeles.map((modele) => ({ id: modele.id, texte: modele.texte }))} selection={dependances.filter((lien) => lien.sujetId === m.id).map((lien) => lien.prerequisId)} />
                  <div className="field" style={{ maxWidth: 340, marginBottom: 10 }}>
                    <label htmlFor={`r-discipline-${m.id}`}>Discipline liée</label>
                    <select id={`r-discipline-${m.id}`} value={m.disciplineId ?? ""} onChange={(e) => lierDiscipline(m.id, e.target.value)}>
                      <option value="">Aucune</option>
                      {disciplines.map((discipline) => <option key={discipline.id} value={discipline.id}>{discipline.icone} {discipline.nom}</option>)}
                    </select>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={() => basculerActif(m.id)}>
                    {m.actif ? "Désactiver" : "Réactiver"}
                  </button>
                </div>
              </div>
            ); })}
          </div>
        )}
      </section>

      <section className="panel panel-pad-lg spot">
        <div className="panel-head">
          <div className="chip teal">
            <IconPlus />
          </div>
          <div className="ph-text">
            <h2>Nouveau modèle</h2>
            <p>Il se matérialisera automatiquement chaque jour concerné</p>
          </div>
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="r-texte">Tâche</label>
            <input
              id="r-texte"
              type="text"
              placeholder="Ex : Réviser 20 min d'espagnol"
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
            />
          </div>
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="r-objectif">Objectif et discipline</label>
            <select id="r-objectif" value={objectifId} onChange={(e) => { setObjectifId(e.target.value); setApport(""); }}>
              <option value="">Aucun lien</option>
              {objectifs.map((objectif) => (
                <option key={objectif.id} value={objectif.id}>
                  {objectif.discipline ? `${objectif.discipline} · ` : ""}{objectif.nom}
                </option>
              ))}
            </select>
          </div>
        </div>

        {objectifChoisi && (
          <div className="apport">
            <label htmlFor="r-apport">À chaque coche, ça avance de</label>
            <span className="apport-saisie"><input id="r-apport" inputMode="decimal" placeholder="0" value={apport} onChange={(e) => setApport(e.target.value)} /><i>{uniteApport(objectifChoisi)}</i></span>
          </div>
        )}

        <div className="row">
          <div className="field">
            <label htmlFor="r-discipline">Discipline de la routine</label>
            <select id="r-discipline" value={disciplineId} onChange={(e) => setDisciplineId(e.target.value)}>
              <option value="">Hériter de l’objectif</option>
              {disciplines.map((discipline) => <option key={discipline.id} value={discipline.id}>{discipline.icone} {discipline.nom}</option>)}
            </select>
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <label>Fréquence</label>
          <Segmented
            full
            ariaLabel="Fréquence"
            value={frequence}
            onChange={setFrequence}
            options={[
              { value: "journaliere", label: "Journalière" },
              { value: "hebdomadaire", label: "Hebdomadaire" },
            ]}
          />
        </div>

        {frequence === "hebdomadaire" && (
          <div style={{ marginBottom: 14 }}>
            <label>Jours concernés</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {JOURS.map((j) => (
                <button
                  key={j.valeur}
                  type="button"
                  className={`pill pill-day ${joursSemaine.includes(j.valeur) ? "on" : ""}`}
                  onClick={() => toggleJour(j.valeur)}
                  aria-pressed={joursSemaine.includes(j.valeur)}
                >
                  {j.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="row">
          <div className="field">
            <label htmlFor="r-heure">Heure (optionnel)</label>
            <input id="r-heure" type="time" value={heure} onChange={(e) => setHeure(e.target.value)} />
          </div>
        </div>

        <button className="btn-primary" onClick={creer} disabled={saving}>
          <IconPlus style={{ width: 15, height: 15 }} />
          {saving ? "Création…" : "Créer le modèle"}
        </button>
      </section>
    </div>
  );
}
