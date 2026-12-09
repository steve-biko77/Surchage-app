"use client";

import { useMemo, useState } from "react";

type Entree = {
  date: string;
  texte: string;
  type: "jour" | "checkin";
  label: string;
  icone?: string;
  couleur?: string;
};

function formatDate(iso: string) {
  const date = new Date(`${iso}T12:00:00`);
  return {
    jour: date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }),
    annee: String(date.getFullYear()),
    recherche: date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }),
  };
}

function normaliser(texte: string) {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr-FR");
}

export default function JournalArchive({ entrees }: { entrees: Entree[] }) {
  const [recherche, setRecherche] = useState("");
  const [source, setSource] = useState<"toutes" | "jour" | "checkin">("toutes");
  const resultat = useMemo(() => {
    const terme = normaliser(recherche.trim());
    return entrees.filter((entree) => {
      if (source !== "toutes" && entree.type !== source) return false;
      if (!terme) return true;
      const date = formatDate(entree.date).recherche;
      return normaliser(`${entree.label} ${entree.texte} ${date}`).includes(terme);
    });
  }, [entrees, recherche, source]);

  return (
    <section className="journal-archive" aria-labelledby="journal-archive-title">
      <div className="journal-archive-toolbar">
        <div className="journal-archive-toolbar-head">
          <div>
            <h2 id="journal-archive-title">Ta chronique</h2>
            <p>Notes et check-ins, lisibles et retrouvables.</p>
          </div>
          <span className="journal-result-count" aria-live="polite">{resultat.length} entrée{resultat.length > 1 ? "s" : ""}</span>
        </div>
        <label className="journal-search-label">
          <span>Rechercher dans tes notes</span>
          <input
            type="search"
            value={recherche}
            onChange={(event) => setRecherche(event.target.value)}
            placeholder="Un mot, une idée, une date…"
          />
        </label>
        <div className="journal-filters" role="group" aria-label="Filtrer les entrées">
          {([
            ["toutes", "Toutes"],
            ["jour", "Notes de journée"],
            ["checkin", "Disciplines"],
          ] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={source === value} onClick={() => setSource(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {resultat.length === 0 ? (
        <div className="journal-archive-empty">
          <strong>{entrees.length === 0 ? "Ta chronique commence quand tu veux." : "Aucune entrée ne correspond."}</strong>
          <p>{entrees.length === 0 ? "Une note de journée ou un mot après une discipline apparaîtra ici." : "Essaie un autre mot ou enlève un filtre."}</p>
          {(recherche || source !== "toutes") && <button type="button" onClick={() => { setRecherche(""); setSource("toutes"); }}>Effacer les filtres</button>}
        </div>
      ) : (
        <div className="journal-reader-list">
          {resultat.map((entree, index) => {
            const date = formatDate(entree.date);
            const couleur = entree.couleur ?? "var(--brand)";
            return (
              <article className="journal-reader-entry" key={`${entree.date}-${entree.type}-${index}`}>
                <div className="journal-reader-date"><strong>{date.jour}</strong><span>{date.annee}</span></div>
                <div className="journal-reader-copy" style={{ borderLeftColor: couleur }}>
                  <div className="journal-reader-source" style={{ color: couleur }}>
                    {entree.icone && <span aria-hidden="true">{entree.icone}</span>}
                    {entree.label}
                    <time dateTime={entree.date}>{date.recherche}</time>
                  </div>
                  <p>{entree.texte}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
