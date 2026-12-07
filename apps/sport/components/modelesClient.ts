// Acces client aux modeles de seance (SURCH-17).
//
// Les modeles vivent desormais en base. Avant, ils etaient dans le localStorage
// du navigateur. Ce module lit l'API et, au premier chargement sur un appareil,
// remonte une fois les modeles locaux qui ne sont pas deja en base -- sans
// jamais effacer le stockage local avant d'avoir la confirmation serveur.

export type ModeleDTO = {
  id: string;
  nom: string;
  exerciceIds: string[];
  disciplineId: string | null;
  createdAt: string | null;
};

const MODELES_KEY = "surcharge_modeles_seance";
const MIGRES_KEY = "surcharge_modeles_migres";

type ModeleLocal = { nom: string; exerciceIds: string[] };

/** Signature d'un modele pour dedupliquer (nom + composition ordonnee). */
function signature(nom: string, exerciceIds: string[]): string {
  return `${nom}\u0000${exerciceIds.join(",")}`;
}

async function lireApi(): Promise<ModeleDTO[] | null> {
  try {
    const res = await fetch("/api/modeles");
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return null;
  }
}

/**
 * Remonte les modeles du navigateur en base, une seule fois par appareil.
 * Ne touche jamais aux donnees locales : en cas d'echec reseau, on ne pose pas
 * le drapeau, donc une nouvelle tentative aura lieu au prochain chargement.
 */
async function migrerDepuisLocalStorage(dejaEnBase: ModeleDTO[]): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (localStorage.getItem(MIGRES_KEY)) return;

    const raw = localStorage.getItem(MODELES_KEY);
    if (!raw) {
      localStorage.setItem(MIGRES_KEY, "1");
      return;
    }

    let locaux: ModeleLocal[];
    try {
      const parsed = JSON.parse(raw);
      locaux = Array.isArray(parsed) ? parsed : [];
    } catch {
      // stockage corrompu : rien a reprendre, on marque comme fait
      localStorage.setItem(MIGRES_KEY, "1");
      return;
    }

    const presentes = new Set(dejaEnBase.map((m) => signature(m.nom, m.exerciceIds)));
    let toutRemonte = true;

    for (const m of locaux) {
      if (!m || !m.nom || !Array.isArray(m.exerciceIds) || m.exerciceIds.length === 0) continue;
      if (presentes.has(signature(m.nom, m.exerciceIds))) continue; // deja en base
      try {
        const res = await fetch("/api/modeles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nom: m.nom, exerciceIds: m.exerciceIds }),
        });
        if (!res.ok) {
          toutRemonte = false;
          break;
        }
      } catch {
        toutRemonte = false;
        break;
      }
    }

    // Confirme cote serveur : on abandonne le stockage local (sans l'effacer,
    // il reste en secours). Si un envoi a echoue, pas de drapeau -> on reessaiera.
    if (toutRemonte) localStorage.setItem(MIGRES_KEY, "1");
  } catch {
    // localStorage indisponible : on ne fait rien, la base reste la source
  }
}

/**
 * Charge les modeles depuis la base, apres avoir repris une fois l'existant du
 * navigateur. Renvoie [] si l'API est injoignable.
 */
export async function chargerModeles(): Promise<ModeleDTO[]> {
  const avant = await lireApi();
  if (avant === null) return []; // API injoignable : on ne migre pas, on ne perd rien
  await migrerDepuisLocalStorage(avant);
  const apres = await lireApi();
  return apres ?? avant;
}

export async function creerModele(nom: string, exerciceIds: string[]): Promise<boolean> {
  try {
    const res = await fetch("/api/modeles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom, exerciceIds }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function renommerModele(id: string, nom: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/modeles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nom }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function supprimerModele(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/modeles/${id}`, { method: "DELETE" });
    return res.ok;
  } catch {
    return false;
  }
}
