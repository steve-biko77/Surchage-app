# free-exercise-db — jeu d'exercices libre de droits

- **Source** : https://github.com/yuhonas/free-exercise-db
- **Fichier repris** : `dist/exercises.json` (branche `main`)
- **Téléchargé le** : 2026-12-08
- **Licence** : The Unlicense (domaine public) — voir `LICENSE` dans ce dossier.
- **Contenu** : 880 exercices, chacun avec `id` (slug stable), `name`, `force`,
  `level`, `mechanic`, `equipment`, `primaryMuscles`, `secondaryMuscles`,
  `instructions`, `category`, `images`.

Vendorisé dans le dépôt, à l'image du tracé anatomique (`lib/anatomie/`), pour
que l'import (SURCH-14) soit reproductible sans dépendre d'un accès réseau au
moment du déploiement. Les images ne sont pas copiées : elles sont servies via
le CDN jsDelivr (voir `lib/referentiel/mapping.ts`, `urlImage`).

Mise à jour : retélécharger `dist/exercises.json` par-dessus le fichier, puis
relancer le script d'import (idempotent, upsert sur `ref_externe`).
