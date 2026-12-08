// Points d'entree HTTP de Better Auth (SURCH-22) : sign-up, sign-in, sign-out,
// session... Tout /api/auth/* est servi ici. Route publique (exclue du
// garde-fou, cf. middleware.ts) : c'est par elle qu'on se connecte.
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
