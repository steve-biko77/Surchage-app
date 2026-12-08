-- SURCH-13 : champs du referentiel d'exercices sur la table exercices.
--
-- Toutes les colonnes sont nullables et sans valeur par defaut : la version de
-- l'application deployee AVANT cette migration continue de fonctionner apres,
-- et les 36 exercices existants recoivent ces champs a vide. Le remplissage est
-- le travail de SURCH-14 (import du referentiel libre de droits).
--
-- Idempotent (ADD COLUMN IF NOT EXISTS) : rejouable sans erreur. A appliquer
-- sur la branche dev puis sur la prod ; le collage se fait cote humain ou via
-- la console Neon.

ALTER TABLE "exercices" ADD COLUMN IF NOT EXISTS "equipement" text;
ALTER TABLE "exercices" ADD COLUMN IF NOT EXISTS "niveau" text;
ALTER TABLE "exercices" ADD COLUMN IF NOT EXISTS "mecanique" text;
ALTER TABLE "exercices" ADD COLUMN IF NOT EXISTS "type_effort" text;
ALTER TABLE "exercices" ADD COLUMN IF NOT EXISTS "instructions" text[];
ALTER TABLE "exercices" ADD COLUMN IF NOT EXISTS "media_urls" text[];
ALTER TABLE "exercices" ADD COLUMN IF NOT EXISTS "video_url" text;
ALTER TABLE "exercices" ADD COLUMN IF NOT EXISTS "repos_recommande_sec" integer;
