-- SURCH-14 : marquage des exercices de reference (bibliotheque independante
-- des programmes). Option B retenue : un exercice de reference est une ligne de
-- la table exercices sans programme (programme_id NULL), marquee est_reference.
--
-- est_reference : false par defaut -> les 36 exercices existants restent des
-- exercices d'usage, inchanges. ref_externe : identifiant stable du jeu
-- free-exercise-db, cle d'idempotence de l'import.
--
-- Index unique partiel sur ref_externe (uniquement quand il est renseigne) :
-- garantit qu'un meme exercice de reference n'est pas insere deux fois, sans
-- contraindre les exercices d'usage (ref_externe NULL).
--
-- Idempotent, a appliquer sur dev puis prod.

ALTER TABLE "exercices" ADD COLUMN IF NOT EXISTS "est_reference" boolean NOT NULL DEFAULT false;
ALTER TABLE "exercices" ADD COLUMN IF NOT EXISTS "ref_externe" text;

CREATE UNIQUE INDEX IF NOT EXISTS "exercices_ref_externe_unique"
  ON "exercices" ("ref_externe")
  WHERE "ref_externe" IS NOT NULL;
