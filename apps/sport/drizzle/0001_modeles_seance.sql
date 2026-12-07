-- SURCH-17 : table des modeles de seance reutilisables.
-- A appliquer sur la base dev (branche Neon de previsualisation) ET sur la prod.
-- Le depot applique son schema via `npx drizzle-kit push` ; ce fichier reprend
-- le DDL equivalent, utilisable tel quel dans l'editeur SQL de Neon.
-- Le collage/execution avec la chaine de connexion se fait cote humain.

CREATE TABLE IF NOT EXISTS "modeles_seance" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "nom" text NOT NULL,
  "discipline_id" uuid REFERENCES "disciplines"("id"),
  "exercice_ids" text NOT NULL,
  "created_at" timestamp DEFAULT now()
);
