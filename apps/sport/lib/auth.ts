import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db/client";
import { user, session, account, verification } from "./db/auth-schema";

// Authentification (SURCH-22). Better Auth, auto-heberge dans notre propre
// Postgres Neon via Drizzle : aucun SaaS tiers, les donnees d'auth restent dans
// notre base. E-mail + mot de passe (hache par Better Auth, jamais en clair).
//
// Session longue pour l'usage mobile en salle : 60 jours, rafraichie au plus
// une fois par jour. Le cookie est httpOnly/secure (gere par Better Auth), donc
// la session survit a la fermeture de l'app et au redemarrage du telephone.
export const auth = betterAuth({
  // BETTER_AUTH_SECRET : clef de signature (aleatoire), posee cote humain dans
  // Vercel. BETTER_AUTH_URL : l'URL publique du deploiement, pour les callbacks.
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),
  emailAndPassword: { enabled: true },
  session: {
    expiresIn: 60 * 60 * 24 * 60, // 60 jours
    updateAge: 60 * 60 * 24, // prolongee au plus une fois par jour
  },
});
