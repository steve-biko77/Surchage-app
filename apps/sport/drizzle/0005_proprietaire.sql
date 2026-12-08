-- SURCH-23 : colonne proprietaire sur les tables de donnees personnelles.
--
-- proprietaire_id (text) -> user.id de Better Auth. AJOUTEE NULLABLE ici : la
-- bascule fait ensuite le backfill (rattacher l'existant au compte du
-- concepteur) PUIS passe la colonne en NOT NULL, sauf sur exercices ou elle
-- reste nullable (une ligne est_reference est commune, sans proprietaire).
--
-- Depend de 0004_auth.sql (table "user"). Idempotent. A appliquer a la bascule,
-- apres creation du compte concepteur et avant le passage en NOT NULL.

ALTER TABLE "disciplines"        ADD COLUMN IF NOT EXISTS "proprietaire_id" text REFERENCES "user"("id") ON DELETE CASCADE;
ALTER TABLE "programmes"         ADD COLUMN IF NOT EXISTS "proprietaire_id" text REFERENCES "user"("id") ON DELETE CASCADE;
ALTER TABLE "exercices"          ADD COLUMN IF NOT EXISTS "proprietaire_id" text REFERENCES "user"("id") ON DELETE CASCADE;
ALTER TABLE "series"             ADD COLUMN IF NOT EXISTS "proprietaire_id" text REFERENCES "user"("id") ON DELETE CASCADE;
ALTER TABLE "objectifs"          ADD COLUMN IF NOT EXISTS "proprietaire_id" text REFERENCES "user"("id") ON DELETE CASCADE;
ALTER TABLE "objectifs_du_jour"  ADD COLUMN IF NOT EXISTS "proprietaire_id" text REFERENCES "user"("id") ON DELETE CASCADE;
ALTER TABLE "seances_planifiees" ADD COLUMN IF NOT EXISTS "proprietaire_id" text REFERENCES "user"("id") ON DELETE CASCADE;
ALTER TABLE "modeles_seance"     ADD COLUMN IF NOT EXISTS "proprietaire_id" text REFERENCES "user"("id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "disciplines_proprietaire_idx"        ON "disciplines" ("proprietaire_id");
CREATE INDEX IF NOT EXISTS "programmes_proprietaire_idx"         ON "programmes" ("proprietaire_id");
CREATE INDEX IF NOT EXISTS "exercices_proprietaire_idx"          ON "exercices" ("proprietaire_id");
CREATE INDEX IF NOT EXISTS "series_proprietaire_idx"             ON "series" ("proprietaire_id");
CREATE INDEX IF NOT EXISTS "objectifs_proprietaire_idx"          ON "objectifs" ("proprietaire_id");
CREATE INDEX IF NOT EXISTS "objectifs_du_jour_proprietaire_idx"  ON "objectifs_du_jour" ("proprietaire_id");
CREATE INDEX IF NOT EXISTS "seances_planifiees_proprietaire_idx" ON "seances_planifiees" ("proprietaire_id");
CREATE INDEX IF NOT EXISTS "modeles_seance_proprietaire_idx"     ON "modeles_seance" ("proprietaire_id");

-- Backfill (a la bascule, apres creation du compte concepteur <ID>) :
--   UPDATE "disciplines"        SET "proprietaire_id" = '<ID>' WHERE "proprietaire_id" IS NULL;
--   ... (idem pour chaque table ci-dessus) ...
--   UPDATE "exercices"          SET "proprietaire_id" = '<ID>' WHERE "proprietaire_id" IS NULL AND "est_reference" = false;
-- Puis passage en NOT NULL (sauf exercices) :
--   ALTER TABLE "disciplines"   ALTER COLUMN "proprietaire_id" SET NOT NULL;
--   ... (idem, hors exercices) ...
