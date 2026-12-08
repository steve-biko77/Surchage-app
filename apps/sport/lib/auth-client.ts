// Client d'authentification (SURCH-22), pour les ecrans a venir (hors perimetre
// de ce ticket : « ne commence pas par les ecrans »). Fournit signUp.email,
// signIn.email, signOut, getSession cote navigateur. baseURL = meme origine.
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();
