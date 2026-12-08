// Verification de session dans la COUCHE APPLICATION (SURCH-22).
//
// Chaque route qui touche des donnees utilisateur appelle exigerUtilisateur :
// elle recoit l'identifiant du compte, ou une 401. Cet identifiant est ensuite
// propage jusqu'aux depots (SURCH-23). Le domaine, lui, ne connait rien de tout
// cela : il prend des valeurs, il rend des valeurs.
//
// Le garde-fou « ferme par defaut » vit dans middleware.ts (une route oubliee
// est bloquee a l'entree) ; ici on obtient en plus l'identifiant verifie.

import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

/** Identifiant de l'utilisateur de la requete, ou null si pas de session valide. */
export async function utilisateurCourant(req: Request): Promise<string | null> {
  const session = await auth.api.getSession({ headers: req.headers });
  return session?.user?.id ?? null;
}

/** Erreur levee quand une route protegee est appelee sans session. */
export class NonAutorise extends Error {
  constructor() {
    super("Non autorise");
    this.name = "NonAutorise";
  }
}

/**
 * Identifiant de l'utilisateur, ou leve NonAutorise. A appeler en tete de
 * chaque route qui lit ou ecrit des donnees d'un compte.
 */
export async function exigerUtilisateur(req: Request): Promise<string> {
  const id = await utilisateurCourant(req);
  if (!id) throw new NonAutorise();
  return id;
}

/** Transforme NonAutorise en reponse 401 ; relaie les autres erreurs. */
export function reponseErreur(e: unknown): NextResponse {
  if (e instanceof NonAutorise) {
    return NextResponse.json({ error: "non autorise" }, { status: 401 });
  }
  throw e;
}

/**
 * Identifiant de l'utilisateur pour une page serveur (composant serveur), ou
 * redirection vers la connexion. redirect() interrompt le rendu, donc le type
 * de retour reste string cote appelant.
 */
export async function exigerUtilisateurPage(): Promise<string> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect("/connexion");
  return session.user.id;
}
