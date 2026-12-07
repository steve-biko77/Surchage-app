// Ou suis-je en train d'ecrire ?
//
// Affiche l'hote et la base effectivement atteints par le client, et la
// variable d'environnement d'ou vient la connexion. N'affiche JAMAIS le mot de
// passe ni la chaine complete. A lancer dans n'importe quel environnement pour
// verifier la separation prod / dev avant de jouer une migration ou un seed.
//
//   npm run verifier-base   (depuis apps/journal)

import { infoConnexion } from "../lib/db/client";

try {
  const i = infoConnexion();
  console.log("Environnement :", i.env);
  console.log("Source        :", i.source);
  console.log("Hote          :", i.hote ?? "(inconnu)");
  console.log("Base          :", i.base ?? "(inconnue)");
  console.log("\nLe mot de passe n'est jamais affiche.");
  if (i.env !== "production" && i.source !== "DATABASE_URL_PREVIEW") {
    console.log(
      "\n/!\\  Hors production mais pas via DATABASE_URL_PREVIEW : verifie que cet " +
      "hote n'est pas celui de la production avant d'ecrire quoi que ce soit."
    );
  }
} catch (e) {
  console.error("Impossible de resoudre la connexion :");
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
