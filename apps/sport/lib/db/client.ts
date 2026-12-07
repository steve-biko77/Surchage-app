import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

let _db: ReturnType<typeof drizzle> | null = null;

type Connexion = { chaine: string; source: string };

/**
 * Resout la chaine de connexion et dit DE QUELLE variable elle vient.
 *
 * En previsualisation, DATABASE_URL_PREVIEW passe avant tout : une variable qui
 * echappe a l'integration Neon. Vercel gere DATABASE_URL via l'integration sur
 * "All Environments", donc une separation faite a la main dessus serait
 * ecrasee a la prochaine synchronisation ; une variable d'un autre nom ne peut
 * pas l'etre. Meme montage que le module journal (PROD-11), transpose a la base
 * Neon de Sport (SURCH-8).
 */
function resoudreConnexion(): Connexion {
  if (process.env.VERCEL_ENV === "preview" && process.env.DATABASE_URL_PREVIEW) {
    return { chaine: process.env.DATABASE_URL_PREVIEW, source: "DATABASE_URL_PREVIEW" };
  }

  const candidats: Array<[string, string | undefined]> = [
    ["DATABASE_URL", process.env.DATABASE_URL],
    ["POSTGRES_URL", process.env.POSTGRES_URL],
    ["POSTGRES_PRISMA_URL", process.env.POSTGRES_PRISMA_URL],
    ["POSTGRES_URL_NON_POOLING", process.env.POSTGRES_URL_NON_POOLING],
    ["sport_DATABASE_URL", process.env.sport_DATABASE_URL],
    ["sport_POSTGRES_URL", process.env.sport_POSTGRES_URL],
    ["sport_POSTGRES_URL_NON_POOLING", process.env.sport_POSTGRES_URL_NON_POOLING],
  ];
  for (const [nom, val] of candidats) {
    if (val) return { chaine: val, source: nom };
  }

  throw new Error(
    "Aucune variable de connexion Postgres trouvee (DATABASE_URL / POSTGRES_URL / " +
    "POSTGRES_PRISMA_URL / sport_DATABASE_URL / ...). Verifie Vercel > Settings > " +
    "Environment Variables du projet surchage-app (base Neon dediee, distincte de journal)."
  );
}

/** Hote d'une chaine de connexion, sans jamais exposer le mot de passe. */
function hoteDe(chaine: string): string | null {
  try {
    return new URL(chaine).hostname;
  } catch {
    return null;
  }
}

/**
 * Ceinture de securite : un environnement qui n'est PAS la production ne doit
 * jamais atteindre la base de production.
 *
 * DATABASE_URL est toujours la production (gere par l'integration Neon, present
 * dans tous les environnements). Si, hors production, la connexion resolue
 * tombe sur le meme hote, c'est qu'on s'apprete a ecrire dans les vraies
 * donnees -- soit DATABASE_URL_PREVIEW manque et on retombe sur DATABASE_URL,
 * soit elle est mal configuree et pointe sur la prod. Dans les deux cas, on
 * refuse de demarrer plutot que de corrompre en silence.
 *
 * La prod a le droit d'etre la prod ; local (VERCEL_ENV absent) n'est pas
 * concerne.
 */
function verifierSeparation(c: Connexion): void {
  const env = process.env.VERCEL_ENV;
  if (!env || env === "production") return;

  const hoteProd = process.env.DATABASE_URL ? hoteDe(process.env.DATABASE_URL) : null;
  const hoteActuel = hoteDe(c.chaine);
  if (hoteProd && hoteActuel && hoteProd === hoteActuel) {
    throw new Error(
      `Refus de demarrer : environnement "${env}" sur la base de PRODUCTION ` +
      `(hote ${hoteActuel}, via ${c.source}). Definis DATABASE_URL_PREVIEW pour cet ` +
      "environnement, pointant sur la branche Neon dev. (SURCH-8)"
    );
  }
}

function getConnectionString(): string {
  const c = resoudreConnexion();
  verifierSeparation(c);
  return c.chaine;
}

/**
 * Hote, base et variable d'origine effectivement atteints -- JAMAIS le mot de
 * passe ni la chaine complete. Sert a scripts/verifier-base.ts pour repondre
 * a "ou suis-je en train d'ecrire ?" dans n'importe quel environnement.
 */
export function infoConnexion(): {
  env: string;
  source: string;
  hote: string | null;
  base: string | null;
} {
  const c = resoudreConnexion();
  let base: string | null = null;
  try {
    base = new URL(c.chaine).pathname.replace(/^\//, "") || null;
  } catch {
    base = null;
  }
  return {
    env: process.env.VERCEL_ENV ?? "local",
    source: c.source,
    hote: hoteDe(c.chaine),
    base,
  };
}

// Lazy singleton : la connexion n'est creee qu'au premier vrai appel,
// jamais au chargement du module (evite de casser le build Next.js).
function getDb() {
  if (!_db) {
    const pool = new Pool({
      connectionString: getConnectionString(),
      ssl: { rejectUnauthorized: false },
    });
    _db = drizzle(pool, { schema });
  }
  return _db;
}

export const db = new Proxy({} as ReturnType<typeof drizzle>, {
  get(_target, prop) {
    return (getDb() as any)[prop];
  },
});
