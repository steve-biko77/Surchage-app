-- Liens explicites entre étapes et entre modèles récurrents.
CREATE TABLE IF NOT EXISTS taches_dependances (
  tache_id uuid NOT NULL REFERENCES taches(id) ON DELETE CASCADE,
  prerequis_id uuid NOT NULL REFERENCES taches(id) ON DELETE CASCADE,
  PRIMARY KEY (tache_id, prerequis_id),
  CHECK (tache_id <> prerequis_id)
);

CREATE TABLE IF NOT EXISTS recurrentes_dependances (
  modele_id uuid NOT NULL REFERENCES taches_recurrentes(id) ON DELETE CASCADE,
  prerequis_id uuid NOT NULL REFERENCES taches_recurrentes(id) ON DELETE CASCADE,
  PRIMARY KEY (modele_id, prerequis_id),
  CHECK (modele_id <> prerequis_id)
);
