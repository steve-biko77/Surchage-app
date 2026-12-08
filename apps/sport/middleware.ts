// Garde-fou FERME PAR DEFAUT (SURCH-22).
//
// Toute route /api/* exige un cookie de session, SAUF l'authentification
// elle-meme (/api/auth/*). Une route ajoutee demain sans controle propre est
// donc bloquee a l'entree : c'est la seule disposition qui survit a l'oubli.
// La validation reelle de la session (acces base) se fait dans chaque route via
// exigerUtilisateur ; ici on verifie seulement, au bord, la presence du cookie.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export const config = {
  matcher: ["/api/:path*"],
};

export function middleware(req: NextRequest) {
  // L'authentification est publique : c'est par elle qu'on obtient une session.
  if (req.nextUrl.pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }
  const cookie = getSessionCookie(req);
  if (!cookie) {
    return NextResponse.json({ error: "non autorise" }, { status: 401 });
  }
  return NextResponse.next();
}
