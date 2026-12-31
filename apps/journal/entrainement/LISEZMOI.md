# Le cerveau de l'acolyte

Un petit réseau (217 Ko) entraîné de zéro sur des phrases françaises fabriquées, puis exécuté sur l'appareil, sans réseau ni dépendance : `lib/agent/` est du TypeScript pur, réutilisable tel quel sur le bureau et le téléphone.

- `verbes.txt` : verbes et compléments. Ajouter une ligne enrichit son vocabulaire.
- `gen.py` : fabrique les phrases, avec fautes et abréviations.
- `entrainer.py 7000` : entraîne (environ 4 min sur processeur) et écrit `lib/agent/modele.json`. Demande `pip install jax optax`.
- `npx tsx entrainement/mesurer.ts entrainement/essais-final.txt` : mesure sur des phrases écrites à la main.

Première mesure sur des phrases difficiles jamais vues : 21/30, puis 21/25 après élargissement du vocabulaire. Ces fichiers ont servi depuis à régler le modèle ; pour un nouveau chiffre honnête, écrire de nouvelles phrases.

Sur 40 autres phrases neuves (`affinage/essais-affinage.txt`) : 24/40. C'est le score à battre par un modèle affiné sur carte graphique, voir `affinage/MISSION.md`.
