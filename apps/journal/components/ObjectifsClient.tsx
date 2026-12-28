"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { showToast } from "@/lib/toast";
import { ProgressRing } from "./charts";
import Segmented from "./Segmented";
import { IconTarget, IconPlus, IconClock, IconX } from "./icons";
import ArcObjectifs from "./ArcObjectifs";

type TypeObjectif = "temps" | "metrique";
type Sens = "croissant" | "decroissant";

const LETTRES = ["L", "M", "M", "J", "V", "S", "D"];

/**
 * L'indice visuel de la semaine : un cercle dont la couleur va du rouge au
 * vert. Il ne tient compte que des objectifs qui déclarent un rythme — ceux
 * qui n'en ont pas sont ignorés, pas comptés à zéro, sinon l'indice
 * annoncerait un échec là où il n'y a simplement rien de mesuré.
 *
 * Il se calcule entièrement à la lecture. Aucun score n'est stocké : c'est ce
 * qui permet de corriger une journée passée sans corrompre l'indice.
 */
function IndiceProductivite({ valeur }: { valeur: number }) {
  const palier =
    valeur < 40 ? "faible" : valeur < 70 ? "moyen" : valeur < 85 ? "bon" : "excellent";
  const legende = {
    faible: "la semaine décroche",
    moyen: "le rythme tient à peu près",
    bon: "bonne semaine",
    excellent: "rythme tenu",
  }[palier];

  return (
    <div className={`indice ${palier}`} title={legende}>
      <span className="indice-cercle" aria-hidden="true">
        <span className="indice-valeur">{valeur}</span>
      </span>
      <span className="indice-texte">
        <strong>Indice de la semaine</strong>
        {legende}
      </span>
    </div>
  );
}

/**
 * La semaine de l'objectif : une pastille par jour, pleine quand l'objectif a
 * avancé ce jour-là, et le rapport au rythme visé.
 *
 * Sans rythme déclaré, on n'affiche pas de pourcentage — on propose de le
 * fixer. Un pourcentage sans dénominateur ne mesurerait rien.
 */
function CoherenceSemaine({
  objectif,
  semaine,
  today,
  onRythme,
}: {
  objectif: Objectif;
  semaine: string[];
  today: string;
  onRythme: (jours: number | null) => void;
}) {
  const faits = new Set(objectif.joursTravailles);
  const palier =
    objectif.coherence == null
      ? ""
      : objectif.coherence < 40
        ? "faible"
        : objectif.coherence < 70
          ? "moyen"
          : objectif.coherence < 85
            ? "bon"
            : "excellent";

  return (
    <div className="coh">
      <div className="coh-haut">
        <span className="coh-titre">Cohérence semaine</span>
        {objectif.coherence == null ? (
          <span className="coh-absente">rythme non fixé</span>
        ) : (
          <span className={`coh-valeur ${palier}`}>
            {objectif.coherence}%
            <span className="coh-detail">
              {objectif.joursFaits}/{objectif.joursParSemaine} j
            </span>
          </span>
        )}
      </div>

      <ol className="coh-jours" aria-label="Jours travaillés cette semaine">
        {semaine.map((d, i) => (
          <li
            key={d}
            className={[
              faits.has(d) ? "ok" : "",
              d === today ? "today" : "",
              d > today ? "futur" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <span aria-hidden="true">{LETTRES[i]}</span>
            <span className="sr-only">{faits.has(d) ? "travaillé" : "non travaillé"}</span>
          </li>
        ))}
      </ol>

      <div className="coh-bas">
        {objectif.alerte === "neglige" && (
          <span className="tag amber">pas encore touché cette semaine</span>
        )}
        {objectif.alerte === "hors-rythme" && (
          <span className="tag rose">rythme hors d&apos;atteinte cette semaine</span>
        )}
        <label className="coh-rythme">
          Viser
          <select
            value={objectif.joursParSemaine ?? ""}
            onChange={(e) => onRythme(e.target.value ? Number(e.target.value) : null)}
            aria-label={`Rythme visé pour ${objectif.nom}`}
          >
            <option value="">—</option>
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option key={n} value={n}>
                {n} j/sem
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

type Objectif = {
  id: string;
  nom: string;
  parentId?: string | null;
  disciplineId?: string | null;
  disciplineNom?: string | null;
  disciplineIcone?: string | null;
  type: TypeObjectif;
  deadline: string | null;
  heuresCible: number | null;
  minutesInvesties: number;
  rawUnite: string | null;
  valeurCible: number | null;
  valeurActuelle: number | null;
  progression: number;
  unite: string;
  /** Rythme visé, dénominateur de la cohérence. Null = pas de rythme fixé. */
  joursParSemaine: number | null;
  /** 0..100, ou null sans rythme visé. */
  coherence: number | null;
  joursFaits: number;
  joursTravailles: string[];
  alerte: "neglige" | "hors-rythme" | null;
};

export default function ObjectifsClient({
  initialObjectifs,
  indice,
  semaine,
  today,
  disciplines = [],
}: {
  initialObjectifs: Objectif[];
  /** Indice de productivité de la semaine, null si aucun objectif n'a de rythme. */
  indice: number | null;
  semaine: string[];
  today: string;
  disciplines?: { id: string; nom: string; icone: string; couleur: string }[];
}) {
  const router = useRouter();
  const [type, setType] = useState<TypeObjectif>("temps");
  const [nom, setNom] = useState("");
  const [heures, setHeures] = useState(20);
  const [rythme, setRythme] = useState("");
  const [uniteLibre, setUniteLibre] = useState("");
  const [valeurDepart, setValeurDepart] = useState(0);
  const [valeurCible, setValeurCible] = useState(100);
  const [sens, setSens] = useState<Sens>("croissant");
  const [deadline, setDeadline] = useState("");
  const [disciplineId, setDisciplineId] = useState("");
  const [saving, setSaving] = useState(false);
  const [valeurInputs, setValeurInputs] = useState<Record<string, string>>({});
  // L'éventail est la vue par défaut : il montre, la liste compare. Les deux
  // existent parce qu'aucune ne remplace l'autre — un carrousel ne sert à rien
  // pour mettre deux objectifs côte à côte.
  const [vue, setVue] = useState<"eventail" | "liste">("eventail");
  const [actif, setActif] = useState(0);
  // La rotation se fige pendant qu'on saisit dans la fiche : voir les cartes
  // défiler sous un champ qu'on remplit est le meilleur moyen de perdre le fil.
  const [saisieEnCours, setSaisieEnCours] = useState(false);

  // Une suppression peut laisser l'index hors des bornes.
  const nb = initialObjectifs.length;
  useEffect(() => {
    setActif((a) => (a >= nb ? Math.max(0, nb - 1) : a));
  }, [nb]);

  async function creer() {
    if (!nom) {
      showToast("Nomme l'objectif");
      return;
    }
    if (type === "temps" && !heures) return;
    if (type === "metrique" && (!uniteLibre || valeurCible == null)) {
      showToast("Précise l'unité et la valeur cible");
      return;
    }

    setSaving(true);
    await fetch("/api/objectifs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(type === "temps"
          ? { nom, disciplineId: disciplineId || null, heuresCible: heures, deadline: deadline || null, type }
          : { nom, disciplineId: disciplineId || null, deadline: deadline || null, type, unite: uniteLibre, valeurDepart, valeurCible, sens }),
        joursParSemaine: rythme ? Number(rythme) : null,
      }),
    });
    setNom("");
    setRythme("");
    setHeures(20);
    setUniteLibre("");
    setValeurDepart(0);
    setValeurCible(100);
    setSens("croissant");
    setDeadline("");
    setDisciplineId("");
    setSaving(false);
    showToast("Objectif créé");
    router.refresh();
  }

  async function ajouterMinutes(id: string, minutes: number) {
    await fetch(`/api/objectifs/${id}/minutes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ minutes }),
    });
    showToast(minutes >= 60 ? "+1 h enregistrée" : `+${minutes} min enregistrées`);
    router.refresh();
  }

  async function mettreAJourValeur(id: string) {
    const valeur = parseFloat(valeurInputs[id]);
    if (Number.isNaN(valeur)) {
      showToast("Entre une valeur");
      return;
    }
    await fetch(`/api/objectifs/${id}/valeur`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ valeur }),
    });
    setValeurInputs((prev) => ({ ...prev, [id]: "" }));
    showToast("Progression mise à jour");
    router.refresh();
  }

  async function supprimer(id: string) {
    await fetch(`/api/objectifs/${id}`, { method: "DELETE" });
    router.refresh();
  }

  async function changerRythme(id: string, jours: number | null) {
    await fetch(`/api/objectifs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ joursParSemaine: jours }),
    });
    showToast(jours ? `Rythme : ${jours} jour${jours > 1 ? "s" : ""} par semaine` : "Rythme retiré");
    router.refresh();
  }

  async function changerParent(id: string, value: string) {
    const response = await fetch(`/api/objectifs/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ parentId: value || null }),
    });
    if (!response.ok) {
      const erreur = await response.json().catch(() => ({}));
      showToast(erreur.error ?? "Impossible de relier les objectifs");
      return;
    }
    showToast(value ? "Objectifs reliés" : "Lien retiré");
    router.refresh();
  }

  async function changerDiscipline(id: string, value: string) {
    await fetch(`/api/objectifs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ disciplineId: value || null }),
    });
    showToast(value ? "Objectif relié à sa discipline" : "Lien de discipline retiré");
    router.refresh();
  }

  return (
    <div className="grid g-main">
      <section className="panel panel-pad-lg spot">
        <div className="panel-head">
          <div className="chip">
            <IconTarget />
          </div>
          <div className="ph-text">
            <h2>Objectifs en cours</h2>
            <p>
              {initialObjectifs.length === 0
                ? "Aucun pour l'instant"
                : `${initialObjectifs.length} objectif${initialObjectifs.length > 1 ? "s" : ""} suivi${initialObjectifs.length > 1 ? "s" : ""}`}
            </p>
          </div>
          <div className="ph-right">
            {indice != null && <IndiceProductivite valeur={indice} />}
            {initialObjectifs.length > 1 && (
              <Segmented
                ariaLabel="Affichage des objectifs"
                value={vue}
                onChange={setVue}
                options={[
                  { value: "eventail", label: "Arc" },
                  { value: "liste", label: "Liste" },
                ]}
              />
            )}
          </div>
        </div>

        {initialObjectifs.length === 0 ? (
          <div className="empty">
            <IconTarget />
            Crée ton premier objectif depuis le panneau de droite.
          </div>
        ) : (
          <>
            {vue === "eventail" && initialObjectifs.length > 1 && (
              <ArcObjectifs
                objectifs={initialObjectifs.map((o) => ({
                  id: o.id,
                  nom: o.nom,
                  progression: o.progression,
                  coherence: o.coherence,
                  type: o.type,
                }))}
                actif={actif}
                onActif={setActif}
                gele={saisieEnCours}
              />
            )}

            {/* En éventail, une seule fiche : celle de la carte soulevée. En
                liste, toutes — c'est la vue qui sert à comparer. */}
            <div
              className={vue === "liste" ? "grid g-2" : "obj-solo"}
              onFocusCapture={() => setSaisieEnCours(true)}
              onBlurCapture={() => setSaisieEnCours(false)}
            >
              {(vue === "liste" ? initialObjectifs : [initialObjectifs[actif]].filter(Boolean)).map((o, idx) => {
              const i = vue === "liste" ? idx : actif;
              return (
              <div className="obj-card" key={o.id}>
                <div className="obj-top">
                  <div style={{ display: "flex", gap: 13, alignItems: "center", minWidth: 0 }}>
                    <ProgressRing
                      value={o.progression}
                      size={54}
                      stroke={6}
                      delay={i * 90}
                      color={o.type === "metrique" ? "#6d6ff0" : "#1d7fe0"}
                      colorSoft={o.type === "metrique" ? "#9294f6" : "#4aa3f5"}
                    >
                      <span style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: "-0.02em" }}>{o.progression}%</span>
                    </ProgressRing>
                    <div style={{ minWidth: 0 }}>
                      <div className="obj-name">{o.nom}</div>
                      <div style={{ display: "flex", gap: 6, marginTop: 5, flexWrap: "wrap" }}>
                        <span className={`tag ${o.type === "metrique" ? "" : "brand"}`}>
                          {o.type === "metrique" ? o.rawUnite || "Métrique" : "Temps"}
                        </span>
                        {o.deadline && <span className="tag">échéance {o.deadline}</span>}
                        {o.disciplineNom && <span className="tag teal">{o.disciplineIcone} {o.disciplineNom}</span>}
                      </div>
                    </div>
                  </div>
                  <button className="del" style={{ opacity: 1 }} onClick={() => supprimer(o.id)} aria-label="Supprimer l'objectif">
                    <IconX />
                  </button>
                </div>

                <div className="obj-meta" style={{ marginTop: 10 }}>
                  <span>
                    <strong>{o.unite}</strong>
                  </span>
                </div>

                <CoherenceSemaine
                  objectif={o}
                  semaine={semaine}
                  today={today}
                  onRythme={(v) => changerRythme(o.id, v)}
                />
                <label className="obj-discipline-link">
                  <span>Objectif supérieur · ce parcours y contribue</span>
                  <select value={o.parentId ?? ""} onChange={(e) => changerParent(o.id, e.target.value)} aria-label={`Objectif supérieur de ${o.nom}`}>
                    <option value="">Objectif autonome</option>
                    {initialObjectifs.filter(p => p.id !== o.id).map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}
                  </select>
                </label>
                <label className="obj-discipline-link">
                  <span>Discipline qui nourrit cet objectif</span>
                  <select value={o.disciplineId ?? ""} onChange={(e) => changerDiscipline(o.id, e.target.value)} aria-label={`Discipline liée à ${o.nom}`}>
                    <option value="">Aucune discipline liée</option>
                    {disciplines.map((d) => <option key={d.id} value={d.id}>{d.icone} {d.nom}</option>)}
                  </select>
                </label>

                <div className="obj-actions">
                  {o.type === "temps" ? (
                    [15, 30, 60].map((m) => (
                      <button key={m} type="button" className="pill" onClick={() => ajouterMinutes(o.id, m)}>
                        <IconClock style={{ width: 12, height: 12, display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                        {m < 60 ? `${m} min` : "1 h"}
                      </button>
                    ))
                  ) : (
                    <>
                      <div className="field small" style={{ flex: "1 1 110px" }}>
                        <label htmlFor={`valeur-${o.id}`}>Nouvelle valeur ({o.rawUnite})</label>
                        <input
                          id={`valeur-${o.id}`}
                          type="number"
                          step="0.5"
                          inputMode="decimal"
                          placeholder={String(o.valeurActuelle ?? 0)}
                          value={valeurInputs[o.id] ?? ""}
                          onChange={(e) => setValeurInputs((prev) => ({ ...prev, [o.id]: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") mettreAJourValeur(o.id);
                          }}
                        />
                      </div>
                      <button type="button" className="btn" onClick={() => mettreAJourValeur(o.id)}>
                        Enregistrer
                      </button>
                    </>
                  )}
                </div>
              </div>
              );
            })}
            </div>
          </>
        )}
      </section>

      <section className="panel panel-pad-lg spot">
        <div className="panel-head">
          <div className="chip teal">
            <IconPlus />
          </div>
          <div className="ph-text">
            <h2>Nouvel objectif</h2>
            <p>Du temps investi, ou n&apos;importe quelle métrique</p>
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <Segmented
            full
            ariaLabel="Type d'objectif"
            value={type}
            onChange={setType}
            options={[
              { value: "temps", label: "Temps" },
              { value: "metrique", label: "Métrique libre" },
            ]}
          />
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="o-nom">Nom</label>
            <input
              id="o-nom"
              type="text"
              placeholder={type === "temps" ? "Ex : Apprendre l'espagnol" : "Ex : Monter à 1600 Elo"}
              value={nom}
              onChange={(e) => setNom(e.target.value)}
            />
          </div>
        </div>

        <div className="field" style={{ marginBottom: 14 }}>
          <label htmlFor="o-discipline">Discipline liée</label>
          <select id="o-discipline" value={disciplineId} onChange={(e) => setDisciplineId(e.target.value)}>
            <option value="">Aucune pour l'instant</option>
            {disciplines.map((d) => <option key={d.id} value={d.id}>{d.icone} {d.nom}</option>)}
          </select>
          <small>Valider cette discipline fera aussi avancer l'objectif.</small>
        </div>

        {type === "temps" ? (
          <div className="row">
            <div className="field">
              <label htmlFor="o-heures">Heures visées</label>
              <input
                id="o-heures"
                type="number"
                inputMode="decimal"
                value={heures}
                onChange={(e) => setHeures(parseFloat(e.target.value) || 0)}
              />
            </div>
            <div className="field">
              <label htmlFor="o-deadline">Échéance</label>
              <input id="o-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
          </div>
        ) : (
          <>
            <div className="row">
              <div className="field">
                <label htmlFor="o-unite">Unité</label>
                <input
                  id="o-unite"
                  type="text"
                  placeholder="Elo, pages, km…"
                  value={uniteLibre}
                  onChange={(e) => setUniteLibre(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="o-deadline-metrique">Échéance</label>
                <input
                  id="o-deadline-metrique"
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
            </div>
            <div className="row">
              <div className="field">
                <label htmlFor="o-valeur-depart">Valeur de départ</label>
                <input
                  id="o-valeur-depart"
                  type="number"
                  step="0.5"
                  inputMode="decimal"
                  value={valeurDepart}
                  onChange={(e) => setValeurDepart(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="field">
                <label htmlFor="o-valeur-cible">Valeur cible</label>
                <input
                  id="o-valeur-cible"
                  type="number"
                  step="0.5"
                  inputMode="decimal"
                  value={valeurCible}
                  onChange={(e) => setValeurCible(parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <label>Sens de progression</label>
              <Segmented
                full
                ariaLabel="Sens de progression"
                value={sens}
                onChange={setSens}
                options={[
                  { value: "croissant", label: "Croissant" },
                  { value: "decroissant", label: "Décroissant" },
                ]}
              />
            </div>
          </>
        )}

        {/* Le rythme vaut pour les deux types d'objectif : c'est lui qui rend
            la cohérence hebdomadaire calculable. Facultatif — un objectif
            sans rythme reste un objectif, il n'affiche simplement pas la
            métrique. */}
        <div className="row">
          <div className="field">
            <label htmlFor="o-rythme">Rythme visé</label>
            <select id="o-rythme" value={rythme} onChange={(e) => setRythme(e.target.value)}>
              <option value="">— pas de rythme fixé —</option>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n} jour{n > 1 ? "s" : ""} par semaine
                </option>
              ))}
            </select>
          </div>
        </div>

        <button className="btn-primary" onClick={creer} disabled={saving}>
          <IconPlus style={{ width: 15, height: 15 }} />
          {saving ? "Création…" : "Créer l'objectif"}
        </button>
      </section>
    </div>
  );
}
