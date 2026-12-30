-- Section Idées des notes. Additive et rejouable.
CREATE TABLE IF NOT EXISTS idees (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  texte      text NOT NULL,
  lancee_le  text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
