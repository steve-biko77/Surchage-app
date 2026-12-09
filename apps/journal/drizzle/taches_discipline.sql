-- Add direct discipline links for recurring templates and their generated tasks.
ALTER TABLE taches_recurrentes
  ADD COLUMN IF NOT EXISTS discipline_id uuid REFERENCES disciplines_instances(id);

ALTER TABLE taches
  ADD COLUMN IF NOT EXISTS discipline_id uuid REFERENCES disciplines_instances(id);

-- Preserve the new link on occurrences created after this migration.
UPDATE taches AS task
SET discipline_id = recurrence.discipline_id
FROM taches_recurrentes AS recurrence
WHERE task.tache_recurrente_id = recurrence.id
  AND recurrence.discipline_id IS NOT NULL
  AND task.discipline_id IS NULL;
