# Environnements et bases de donnees

Deux apps, deux bases Neon distinctes. Rien n'est partage entre elles.

| App         | Projet Vercel       | Base Neon           |
|-------------|---------------------|---------------------|
| apps/sport  | surchage-app        | base Sport (dediee) |
| apps/journal| journal-productivity| base Journal (dediee)|

## Quelle connexion dans quel environnement

Chaque app resout sa chaine de connexion dans `lib/db/client.ts`, dans cet
ordre :

1. **Previsualisation** (`VERCEL_ENV=preview`) : si `DATABASE_URL_PREVIEW` est
   definie, elle gagne. C'est la branche Neon *dev* (schema seul, donnees
   jetables). Elle existe parce que Vercel gere `DATABASE_URL` via l'integration
   Neon sur « All Environments » : separer les environnements en editant
   `DATABASE_URL` a la main tiendrait jusqu'a la prochaine synchro, qui l'ecrase
   en silence. Une variable d'un autre nom lui echappe (PROD-11 pour journal,
   SURCH-8 pour sport).
2. **Production** (`VERCEL_ENV=production`) : `DATABASE_URL` (geree par
   l'integration), puis les repli `POSTGRES_URL`, etc. Sport a en plus des
   variantes prefixees `sport_…`.
3. **Local** (`VERCEL_ENV` absent) : `DATABASE_URL` de `.env.local`. Aucune
   contrainte de separation (voir garde-fou ci-dessous).

## Garde-fou : jamais la prod hors production

`verifierSeparation()` refuse de demarrer si l'environnement n'est **pas**
`production` et que l'hote resolu est celui de `DATABASE_URL` (toujours la prod,
posee par l'integration dans tous les environnements). Il attrape les deux
cas dangereux :

- une previsualisation sans `DATABASE_URL_PREVIEW`, qui retomberait sur la prod ;
- un `DATABASE_URL_PREVIEW` mal configure qui pointerait sur l'hote de prod.

L'erreur est explicite et ne contient jamais le mot de passe. Le local
(`VERCEL_ENV` absent) n'est pas concerne : on y branche la base qu'on veut.

## Verifier ou on ecrit

Avant une migration, un seed ou en cas de doute :

```
cd apps/sport      # ou apps/journal
npm run verifier-base
```

Affiche l'environnement, la variable source, l'hote et le nom de la base
atteints — **jamais** le mot de passe ni la chaine complete. Un hote different
selon l'environnement confirme que la separation tient.

## Regle de securite

- Jamais de chaine de connexion en clair dans un fichier suivi par git.
- Le collage des secrets dans Vercel / Neon se fait a la main, cote humain.
- `DATABASE_URL_PREVIEW` est posee en portee **Preview** uniquement, dans les
  Environment Variables du projet Vercel concerne.
