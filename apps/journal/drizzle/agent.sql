-- Mémoire de l'acolyte : le dernier fil validé, et les corrections retenues. Additive et rejouable.
CREATE TABLE IF NOT EXISTS agent_echanges (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  texte        text NOT NULL,
  propositions jsonb NOT NULL,
  crees        jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS agent_appris (
  cle        text PRIMARY KEY,
  genre      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
