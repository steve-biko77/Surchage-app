-- Une routine cochée fait avancer l'objectif auquel elle est liée.
ALTER TABLE taches_recurrentes ADD COLUMN IF NOT EXISTS apport real;
ALTER TABLE taches ADD COLUMN IF NOT EXISTS apport_verse real;
ALTER TABLE taches ADD COLUMN IF NOT EXISTS apport_objectif_id uuid REFERENCES objectifs(id) ON DELETE SET NULL;
