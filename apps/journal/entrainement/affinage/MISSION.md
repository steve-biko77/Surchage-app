# Mission : affiner le cerveau de l'acolyte

Tu travailles sur le PC de Steve (Windows, carte graphique). Il écrit en français, vite, avec des fautes : réponds-lui en français, simplement, sans jargon. Le dossier a été préparé et testé à blanc ailleurs, sans carte graphique : le code tourne, mais **aucun vrai modèle n'a encore été entraîné**.

## Le but
L'acolyte transforme « jai fini le raport et demain faut que jappelle le garage » en une tâche cochée et une tâche pour demain. Aujourd'hui, un réseau de 217 Ko le fait (`lib/agent/`). Sur les 40 phrases neuves de `essais-affinage.txt`, il en réussit **24, soit 60 %**. On veut savoir si un petit modèle français affiné fait nettement mieux, et s'il reste assez léger pour une app de bureau.

**Il gagne sa place si**, sur ces 40 phrases : au moins **32 réussies**, aucun JSON cassé, moins de 600 Mo une fois compressé, et moins de 2 s par phrase sur le processeur. Sinon, on garde l'actuel et on le dit franchement.

## Règles
- Branche `affinage-acolyte`, créée depuis `ame-lumiere`. Ne touche ni à `main`, ni à `ame-lumiere`, ni au code de l'app (`app/`, `components/`, `lib/`).
- **Le dépôt est public.** `prive/`, `donnees/`, `sorties/` et les poids sont ignorés par git : ne force jamais leur ajout. Aucune phrase personnelle de Steve dans un commit ni dans `RETOUR.md`, seulement des chiffres.
- Aucun secret, aucune connexion à la base de données. Rien n'est publié sur Hugging Face ou ailleurs sans son accord.
- Pas de mention d'assistant ni de co-auteur dans les commits.
- N'ouvre pas `essais-affinage.txt` et ne mesure pas dessus avant l'étape 5. Ne recopie aucune phrase des fichiers `essais-*.txt` dans les données d'entraînement.
- Avant une installation hors de `.venv`, une mise à jour de pilote ou un téléchargement de plus de 5 Go : demande-lui.

## Étapes
Depuis `apps/journal/entrainement/affinage`, avec `$env:PYTHONUTF8 = "1"` et `.\.venv\Scripts\python.exe` comme `python`.

0. **Matériel.** `.\demarrer.ps1`, puis colle la sortie de `verifier.py` dans `RETOUR.md`. Pas de carte NVIDIA, ou moins de 4 Go : arrête-toi, écris le retour, préviens Steve. Un portable doit être branché sur secteur.
1. **Données.** `python donnees.py 40000`. Lis 50 exemples au hasard dans `donnees/entrainement.jsonl` : si une cible est fausse, corrige `donnees.py` et note-le.
2. **Phrases de Steve (facultatif, très utile).** Demande-lui 30 à 60 messages écrits comme il les écrirait. Range-les dans `prive/mes-phrases.jsonl` au format de `exemple-prive.jsonl`, et fais-lui valider les réponses. Relance l'étape 1. Un tiers reste de côté, jamais appris : c'est `evaluer.py --prive`.
3. **Passage court.** `python affiner.py --nom essai --pas 60 --lot N` (N conseillé par `verifier.py`). L'erreur doit baisser. Déduis-en la durée du vrai entraînement et annonce-la à Steve avant de le lancer.
4. **Vrai entraînement.** `python affiner.py --nom luth-a --lot N`, puis `python evaluer.py sorties/luth-a`. Regarde les phrases ratées, cherche des causes générales, améliore `donnees.py` ou les réglages. **Trois tours au plus.** Garde le meilleur sur les essais connus et le contexte.
5. **Verdict, une seule fois.** `python evaluer.py sorties/<meilleur> --fichier essais-affinage.txt`. Ne règle plus rien ensuite. Et `--prive` si l'étape 2 est faite.
6. **Poids et vitesse** (seulement si le verdict dépasse 24). Convertis en GGUF avec llama.cpp (`convert_hf_to_gguf.py`, puis `llama-quantize` en `Q4_K_M`), note la taille, et mesure le temps par phrase **sur le processeur** avec `llama-server`. Vérifie sur une vingtaine de phrases connues que la compression n'abîme pas les réponses. Cette étape n'a pas été testée.
7. **Retour.** Remplis `RETOUR.md`, commite avec tes corrections de scripts, pousse `affinage-acolyte`. Laisse les poids sur le PC et note leur emplacement.

## Choix déjà faits
- **`kurakurai/Luth-0.6B-Instruct`** (français, Apache 2.0) : architecture classique, rapide sous Windows.
- **Pas Luth-2-0.8B au départ**, bien qu'il soit meilleur sur les tests publics : ses couches à attention linéaire tombent sur un calcul très lent sans `flash-linear-attention` et `causal-conv1d`. À tenter sous WSL2 si le premier résultat est proche du but (`--modele kurakurai/Luth-2-0.8B`).
- **Le modèle ne calcule pas les dates** : il recopie « lundi 14h » dans `quand`, et `lib/agent/temps.ts` en fait une date.
- **`evaluer.py` accepte une faute corrigée** (« rapport » pour « raport »). `mesurer.ts`, qui note l'actuel, cherche le mot d'origine : les deux comptent pareil.

## Si ça coince
- Mémoire pleine : divise `--lot` par deux, double `--cumul`. Ensuite `--long 512`.
- `carte vue : False` : torch installé sans CUDA. Désinstalle-le et reprends la commande de pytorch.org.
- L'erreur monte ou devient infinie : `--taux 1e-4`.
- Bloqué plus de 30 minutes sur un même problème : écris où tu en es dans `RETOUR.md`, pousse et préviens Steve. Un retour incomplet et honnête vaut mieux qu'un contournement.
