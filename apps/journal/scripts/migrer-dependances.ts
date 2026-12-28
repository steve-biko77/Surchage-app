import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { sql } from "drizzle-orm";
import { db } from "../lib/db/client";

// La migration additive accompagne le déploiement Vercel après compilation.
async function migrer() {
  if (process.env.VERCEL_ENV !== "production" && !(process.env.VERCEL_ENV === "preview" && process.env.DATABASE_URL_PREVIEW)) return;
  const migration = await readFile(resolve(process.cwd(), "drizzle/dependances.sql"), "utf8");
  await db.execute(sql.raw(migration));
  const structure = await readFile(resolve(process.cwd(), "drizzle/structure-parcours.sql"), "utf8");
  await db.execute(sql.raw(structure));
  console.log("Dépendances et structure des parcours prêtes.");
}

migrer().then(() => process.exit(0)).catch((error: unknown) => {
  console.error("La migration des dépendances a échoué.", error instanceof Error ? error.message : "Erreur de base de données");
  process.exit(1);
});
