// Adapters de sortie - implementent la persistance Journal (Drizzle + Postgres, base dediee).
import { db } from "../db/client";
import {
  disciplinesInstances,
  joursValides,
  objectifs,
  taches,
  tachesRecurrentes,
  notesJour,
  idees,
  googleAuth,
  journalCalendar,
  nudgeState,
  pushSubscriptions,
} from "../db/schema";
import { eq, and, gte, lte, lt, desc, isNotNull, isNull, inArray, sql } from "drizzle-orm";
import { libelleApport, variation } from "@/lib/domain/apport";
import { dependancesRepository } from "./dependances";
import { DependanceError } from "../domain/dependances";

export const disciplinesRepository = {
  async all() {
    return db.select().from(disciplinesInstances);
  },
  async parId(id: string) {
    const [row] = await db.select().from(disciplinesInstances).where(eq(disciplinesInstances.id, id));
    return row ?? null;
  },
  async creer(valeurs: { nom: string; icone: string; couleur: string }) {
    const [row] = await db.insert(disciplinesInstances).values(valeurs).returning();
    return row;
  },
};

export const joursValidesRepository = {
  async parDiscipline(disciplineId: string) {
    return db.select().from(joursValides).where(eq(joursValides.disciplineId, disciplineId));
  },
  async parDisciplineEntreDates(disciplineId: string, dateDebut: string, dateFin: string) {
    return db
      .select()
      .from(joursValides)
      .where(
        and(
          eq(joursValides.disciplineId, disciplineId),
          gte(joursValides.date, dateDebut),
          lte(joursValides.date, dateFin)
        )
      );
  },
  /** Vrai si au moins une discipline (n'importe laquelle) a ete validee a cette date. */
  async uneValidationLe(date: string) {
    const [row] = await db.select().from(joursValides).where(eq(joursValides.date, date));
    return !!row;
  },
  async estValide(disciplineId: string, date: string) {
    const [row] = await db
      .select()
      .from(joursValides)
      .where(and(eq(joursValides.disciplineId, disciplineId), eq(joursValides.date, date)));
    return row ?? null;
  },
  /** Bascule la validation d'une discipline pour une date donnee (note optionnelle a la validation). */
  async toggle(disciplineId: string, date: string, note?: string | null) {
    const existant = await joursValidesRepository.estValide(disciplineId, date);
    if (existant) {
      await db.delete(joursValides).where(eq(joursValides.id, existant.id));
      return false;
    }
    await db.insert(joursValides).values({ disciplineId, date, note: note || null });
    await nudgeStateRepository.enregistrerAction();
    return true;
  },
  /**
   * Pose un etat voulu, contrairement a `toggle` : rejouer la requete (double
   * tap, reseau lent) ne peut pas defaire une validation. Une note ajoutee
   * apres coup met la ligne a jour sans la reinserer, donc sans toucher a
   * `created_at`, qui porte l'heure reelle de la coche.
   */
  async definir(disciplineId: string, date: string, fait: boolean, note?: string | null) {
    const existant = await joursValidesRepository.estValide(disciplineId, date);
    if (!fait) {
      if (existant) await db.delete(joursValides).where(eq(joursValides.id, existant.id));
      return false;
    }
    if (existant) {
      if (note !== undefined) await db.update(joursValides).set({ note }).where(eq(joursValides.id, existant.id));
      return true;
    }
    await db.insert(joursValides).values({ disciplineId, date, note: note ?? null });
    await nudgeStateRepository.enregistrerAction();
    return true;
  },
  /**
   * Dates distinctes ou AU MOINS UNE discipline a ete validee, depuis `dateDebut`.
   * C'est la definition de "jour tenu" pour la serie affichee sur l'accueil :
   * cocher une tache ne compte pas, sinon la serie ne vaudrait plus rien.
   */
  async datesValideesDepuis(dateDebut: string) {
    const rows = await db
      .select({ date: joursValides.date })
      .from(joursValides)
      .where(gte(joursValides.date, dateDebut));
    return [...new Set(rows.map((r) => r.date))];
  },
  /** Identifiants des disciplines validees a cette date. */
  async disciplinesValideesLe(date: string) {
    const rows = await db
      .select({ disciplineId: joursValides.disciplineId })
      .from(joursValides)
      .where(eq(joursValides.date, date));
    return rows.map((r) => r.disciplineId);
  },
  /**
   * Tout l'historique des validations, disciplines confondues.
   *
   * Pour les analyses retroactives : `created_at` est pose depuis le premier
   * jour d'utilisation, donc le profil d'heures des disciplines porte sur
   * l'historique entier et non sur la seule fenetre du rapport. C'est la ou un
   * motif stable devient visible.
   */
  async tous() {
    return db.select().from(joursValides);
  },
  /** Toutes les validations avec note, tous jours confondus (pour la page /journal). */
  async avecNotes() {
    return db
      .select({ id: joursValides.id, date: joursValides.date, note: joursValides.note, disciplineId: joursValides.disciplineId })
      .from(joursValides)
      .where(isNotNull(joursValides.note))
      .orderBy(desc(joursValides.date));
  },
};

export const objectifsRepository = {
  async all() {
    return db.select().from(objectifs);
  },
  async parId(id: string) {
    const [row] = await db.select().from(objectifs).where(eq(objectifs.id, id));
    return row ?? null;
  },
  async create(input: {
    nom: string;
    type: "temps" | "metrique";
    disciplineId: string | null;
    deadline?: string | null;
    heuresCible?: number | null;
    unite?: string | null;
    valeurDepart?: number | null;
    valeurCible?: number | null;
    valeurActuelle?: number | null;
    sens?: "croissant" | "decroissant" | null;
    joursParSemaine?: number | null;
  }) {
    const [row] = await db.insert(objectifs).values(input).returning();
    return row;
  },
  /** Rythme visé : le dénominateur de la cohérence hebdomadaire. */
  async setJoursParSemaine(id: string, jours: number | null) {
    const [row] = await db
      .update(objectifs)
      .set({ joursParSemaine: jours })
      .where(eq(objectifs.id, id))
      .returning();
    return row;
  },
  async setParent(id: string, parentId: string | null) {
    const [row] = await db.update(objectifs).set({ parentId }).where(eq(objectifs.id, id)).returning();
    return row;
  },
  async setDiscipline(id: string, disciplineId: string | null) {
    const [row] = await db.update(objectifs).set({ disciplineId }).where(eq(objectifs.id, id)).returning();
    return row;
  },
  async ajouterMinutes(id: string, minutes: number) {
    const existant = await objectifsRepository.parId(id);
    if (!existant) throw new Error("Objectif introuvable");
    const [row] = await db
      .update(objectifs)
      .set({ minutesInvesties: existant.minutesInvesties + minutes })
      .where(eq(objectifs.id, id))
      .returning();
    return row;
  },
  async setValeurActuelle(id: string, valeur: number) {
    const [row] = await db.update(objectifs).set({ valeurActuelle: valeur }).where(eq(objectifs.id, id)).returning();
    return row;
  },
  async delete(id: string) {
    await db.delete(objectifs).where(eq(objectifs.id, id));
  },
};

/**
 * Traces datées d'avancement, pour la cohérence hebdomadaire.
 *
 * Deux sources, parce que l'app a deux façons de faire avancer un objectif :
 *   - une tâche cochée qui lui est rattachée ;
 *   - une validation de la discipline à laquelle il est rattaché.
 *
 * Limite assumée : `taches` ne garde pas la date de la coche, seulement celle
 * à laquelle la tâche était posée. Une tâche de lundi cochée le jeudi compte
 * donc pour lundi. Corriger ça demanderait une colonne `fait_le` ; en
 * attendant, c'est la date qui fait foi et c'est dit ici plutôt que caché.
 */
export const tracesRepository = {
  async entreDates(dateDebut: string, dateFin: string) {
    const [tachesFaites, validations, objs] = await Promise.all([
      db
        .select({ objectifId: taches.objectifId, date: taches.date })
        .from(taches)
        .where(and(eq(taches.fait, true), gte(taches.date, dateDebut), lte(taches.date, dateFin))),
      db
        .select({ disciplineId: joursValides.disciplineId, date: joursValides.date })
        .from(joursValides)
        .where(and(gte(joursValides.date, dateDebut), lte(joursValides.date, dateFin))),
      db.select({ id: objectifs.id, disciplineId: objectifs.disciplineId }).from(objectifs),
    ]);

    const out: Array<{ objectifId: string; date: string }> = [];
    for (const t of tachesFaites) {
      if (t.objectifId) out.push({ objectifId: t.objectifId, date: t.date });
    }

    // Une discipline peut porter plusieurs objectifs : la valider les fait
    // tous avancer ce jour-là.
    const parDiscipline = new Map<string, string[]>();
    for (const o of objs) {
      if (!o.disciplineId) continue;
      parDiscipline.set(o.disciplineId, [...(parDiscipline.get(o.disciplineId) ?? []), o.id]);
    }
    for (const v of validations) {
      for (const id of parDiscipline.get(v.disciplineId) ?? []) {
        out.push({ objectifId: id, date: v.date });
      }
    }
    return out;
  },
};

export const tachesRepository = {
  async toutes() {
    return db.select().from(taches);
  },
  async parId(id: string) {
    const [row] = await db.select().from(taches).where(eq(taches.id, id));
    return row ?? null;
  },
  /** Un nouveau moment remet le rappel à zéro : il doit pouvoir repartir. */
  async deplacer(id: string, date: string, heure: string | null) {
    const [row] = await db.update(taches).set({ date, heure, rappelEnvoyeA: null }).where(eq(taches.id, id)).returning();
    return row ?? null;
  },
  async parDate(date: string) {
    return db.select().from(taches).where(eq(taches.date, date));
  },
  async entreDates(dateDebut: string, dateFin: string) {
    return db.select().from(taches).where(and(gte(taches.date, dateDebut), lte(taches.date, dateFin)));
  },
  async create(input: {
    date: string;
    texte: string;
    heure?: string | null;
    objectifId?: string | null;
    disciplineId?: string | null;
    tacheRecurrenteId?: string | null;
  }) {
    const [row] = await db.insert(taches).values(input).returning();
    return row;
  },
  /** Vrai si cette tache recurrente a deja ete materialisee pour cette date (idempotence). */
  async existeDejaPourRecurrence(tacheRecurrenteId: string, date: string) {
    const [row] = await db
      .select()
      .from(taches)
      .where(and(eq(taches.tacheRecurrenteId, tacheRecurrenteId), eq(taches.date, date)));
    return !!row;
  },
  async parRecurrenceEtDate(tacheRecurrenteId: string, date: string) {
    const [row] = await db.select().from(taches).where(and(eq(taches.tacheRecurrenteId, tacheRecurrenteId), eq(taches.date, date)));
    return row ?? null;
  },
  /** Taches non faites et non ignorees d'avant `date` -- a fusionner dans l'affichage du jour reel. */
  async reporteesAvant(date: string) {
    return db
      .select()
      .from(taches)
      .where(and(lt(taches.date, date), eq(taches.fait, false), eq(taches.ignoree, false)));
  },
  /** Ecarte definitivement une tache reportee sans effacer qu'elle a existe. */
  async ignorer(id: string) {
    const [row] = await db.update(taches).set({ ignoree: true }).where(eq(taches.id, id)).returning();
    return row;
  },
  /**
   * Bascule l'etat d'une tache et horodate la coche.
   *
   * Decocher remet `faitA` a null : une tache decochee puis recochee porte
   * l'heure de la DERNIERE coche, et pas celle de la premiere. C'est la seule
   * lecture honnete -- garder la premiere heure ferait dire au profil
   * d'habitudes qu'une chose a ete faite a un moment ou elle a ete defaite.
   */
  async setDiscipline(id: string, disciplineId: string | null) {
    const [row] = await db.update(taches).set({ disciplineId }).where(eq(taches.id, id)).returning();
    return row ?? null;
  },
  async setObjectif(id: string, objectifId: string | null) {
    const [row] = await db.update(taches).set({ objectifId }).where(eq(taches.id, id)).returning();
    return row ?? null;
  },
  async toggleFait(id: string) {
    const [existant] = await db.select().from(taches).where(eq(taches.id, id));
    if (!existant) throw new Error("Tache introuvable");
    const fait = !existant.fait;
    const { liens, bloquants } = await dependancesRepository.etatTache(id);
    if (fait && bloquants.length) throw new DependanceError(`Termine d’abord ${bloquants.map((t) => t.texte).join(", ")}.`);
    if (!fait) {
      const suivants = liens.filter((lien) => lien.prerequisId === id).map((lien) => lien.sujetId);
      if (suivants.length) {
        const [terminee] = await db.select({ id: taches.id }).from(taches).where(and(inArray(taches.id, suivants), eq(taches.fait, true)));
        if (terminee) throw new DependanceError("Une étape terminée dépend de celle-ci. Rouvre-la d’abord.");
      }
    }
    // La coche et l'avancement de l'objectif réussissent ensemble ou pas du tout.
    const { row, avance } = await db.transaction(async (tx) => {
      // `fait` dans la condition : un double appui ne verse pas deux fois.
      const [row] = await tx.update(taches).set({ fait, faitA: fait ? new Date() : null })
        .where(and(eq(taches.id, id), eq(taches.fait, existant.fait))).returning();
      if (!row) { const [actuelle] = await tx.select().from(taches).where(eq(taches.id, id)); return { row: actuelle, avance: null }; }
      const verser = async (objectifId: string, apport: number, signe: 1 | -1) => {
        const [o] = await tx.select().from(objectifs).where(eq(objectifs.id, objectifId));
        if (!o) return null;
        const { champ, delta } = variation(o, apport);
        await tx.update(objectifs).set(champ === "minutes"
          ? { minutesInvesties: sql`greatest(0, ${objectifs.minutesInvesties} + ${signe * delta}::int)` }
          : { valeurActuelle: sql`round((coalesce(${objectifs.valeurActuelle}, ${objectifs.valeurDepart}, 0) + ${signe * delta}::real)::numeric, 2)::real` }
        ).where(eq(objectifs.id, objectifId));
        return o;
      };
      if (!fait) {
        if (row.apportVerse && row.apportObjectifId) await verser(row.apportObjectifId, row.apportVerse, -1);
        const [rendue] = await tx.update(taches).set({ apportVerse: null, apportObjectifId: null }).where(eq(taches.id, id)).returning();
        return { row: rendue, avance: null };
      }
      if (!row.tacheRecurrenteId || !row.objectifId) return { row, avance: null };
      const [modele] = await tx.select().from(tachesRecurrentes).where(eq(tachesRecurrentes.id, row.tacheRecurrenteId));
      if (!modele?.apport || modele.objectifId !== row.objectifId) return { row, avance: null };
      const o = await verser(row.objectifId, modele.apport, 1);
      if (!o) return { row, avance: null };
      const [versee] = await tx.update(taches).set({ apportVerse: modele.apport, apportObjectifId: o.id }).where(eq(taches.id, id)).returning();
      return { row: versee, avance: `${libelleApport(o, modele.apport)} sur « ${o.nom} »` };
    });
    if (row.fait) await nudgeStateRepository.enregistrerAction();
    return { ...row, avance };
  },
  async delete(id: string) {
    await db.delete(taches).where(eq(taches.id, id));
  },
  /**
   * Candidates au rappel pour une date : une heure fixee, pas faite, pas
   * ecartee, rappel jamais envoye.
   *
   * Le filtre sur l'heure ECOULEE n'est pas fait ici mais dans le domaine :
   * comparer "HH:mm" a l'heure locale de Paris est une regle metier, et la
   * faire en SQL imposerait au depot de connaitre un fuseau.
   */
  async candidatesAuRappel(date: string) {
    return db
      .select()
      .from(taches)
      .where(
        and(
          eq(taches.date, date),
          isNotNull(taches.heure),
          eq(taches.fait, false),
          eq(taches.ignoree, false),
          isNull(taches.rappelEnvoyeA)
        )
      );
  },
  /**
   * Marque des rappels comme traites. Sert aussi bien apres un envoi qu'apres
   * une peremption : dans les deux cas la tache ne doit plus etre reprise.
   */
  async marquerRappelsTraites(ids: string[]) {
    if (ids.length === 0) return;
    await db.update(taches).set({ rappelEnvoyeA: new Date() }).where(inArray(taches.id, ids));
  },
};

export const tachesRecurrentesRepository = {
  async all() {
    return db.select().from(tachesRecurrentes);
  },
  async actives() {
    return db.select().from(tachesRecurrentes).where(eq(tachesRecurrentes.actif, true));
  },
  async create(input: {
    texte: string;
    frequence: "journaliere" | "hebdomadaire";
    joursSemaine: number[];
    heure?: string | null;
    objectifId?: string | null;
    disciplineId?: string | null;
    apport?: number | null;
  }) {
    const [row] = await db.insert(tachesRecurrentes).values(input).returning();
    return row;
  },
  async setApport(id: string, apport: number | null) {
    const [row] = await db.update(tachesRecurrentes).set({ apport }).where(eq(tachesRecurrentes.id, id)).returning();
    return row ?? null;
  },
  async parId(id: string) {
    const [row] = await db.select().from(tachesRecurrentes).where(eq(tachesRecurrentes.id, id));
    return row ?? null;
  },
  /** Changer d'objectif efface la quantité : 20 minutes ne veulent rien dire sur un objectif en kilos. */
  async setObjectif(id: string, objectifId: string | null, depuis: string) {
    const [row] = await db.update(tachesRecurrentes).set({ objectifId, apport: null }).where(eq(tachesRecurrentes.id, id)).returning();
    if (!row) return null;
    await db.update(taches).set({ objectifId }).where(and(
      eq(taches.tacheRecurrenteId, id), gte(taches.date, depuis), eq(taches.fait, false)
    ));
    return row;
  },
  async setActif(id: string, actif: boolean) {
    const [row] = await db.update(tachesRecurrentes).set({ actif }).where(eq(tachesRecurrentes.id, id)).returning();
    return row;
  },
  async setDiscipline(id: string, disciplineId: string | null, depuis: string) {
    const [row] = await db.update(tachesRecurrentes).set({ disciplineId }).where(eq(tachesRecurrentes.id, id)).returning();
    if (!row) return null;
    await db.update(taches).set({ disciplineId }).where(and(
      eq(taches.tacheRecurrenteId, id), gte(taches.date, depuis), eq(taches.fait, false)
    ));
    return row;
  },
  async delete(id: string) {
    await db.delete(tachesRecurrentes).where(eq(tachesRecurrentes.id, id));
  },
};

export const notesJourRepository = {
  async parDate(date: string) {
    const [row] = await db.select().from(notesJour).where(eq(notesJour.date, date));
    return row ?? null;
  },
  /** Une seule note par jour : cree ou remplace le texte existant. */
  async upsert(date: string, texte: string) {
    const existant = await notesJourRepository.parDate(date);
    if (existant) {
      const [row] = await db
        .update(notesJour)
        .set({ texte, updatedAt: new Date() })
        .where(eq(notesJour.id, existant.id))
        .returning();
      return row;
    }
    const [row] = await db.insert(notesJour).values({ date, texte }).returning();
    return row;
  },
  async toutes() {
    return db.select().from(notesJour).orderBy(desc(notesJour.date));
  },
  async recentes(limite = 3) {
    return db.select().from(notesJour).orderBy(desc(notesJour.date)).limit(limite);
  },
};

export const ideesRepository = {
  async toutes() {
    return db.select().from(idees).orderBy(desc(idees.createdAt));
  },
  async creer(texte: string) {
    const [row] = await db.insert(idees).values({ texte }).returning();
    return row;
  },
  async modifier(id: string, champs: { texte?: string; lanceeLe?: string | null }) {
    const [row] = await db.update(idees).set({ ...champs, updatedAt: new Date() }).where(eq(idees.id, id)).returning();
    return row ?? null;
  },
  async supprimer(id: string) {
    const [row] = await db.delete(idees).where(eq(idees.id, id)).returning();
    return row ?? null;
  },
};

export const googleAuthRepository = {
  async get() {
    const [row] = await db.select().from(googleAuth);
    return row ?? null;
  },
  /** Une seule ligne : upsert le refresh_token recu a la connexion Google. */
  async enregistrerRefreshToken(refreshToken: string) {
    const existant = await googleAuthRepository.get();
    if (existant) {
      const [row] = await db
        .update(googleAuth)
        .set({ refreshToken })
        .where(eq(googleAuth.id, existant.id))
        .returning();
      return row;
    }
    const [row] = await db.insert(googleAuth).values({ refreshToken }).returning();
    return row;
  },
};

export const journalCalendarRepository = {
  async get() {
    const [row] = await db.select().from(journalCalendar);
    return row ?? null;
  },
  async enregistrer(googleCalendarId: string) {
    const [row] = await db.insert(journalCalendar).values({ googleCalendarId }).returning();
    return row;
  },
};

export const nudgeStateRepository = {
  async get() {
    const [row] = await db.select().from(nudgeState);
    return row ?? null;
  },
  /** Cree la ligne unique d'etat au premier acces. */
  async getOuCreer() {
    const existant = await nudgeStateRepository.get();
    if (existant) return existant;
    const [row] = await db.insert(nudgeState).values({}).returning();
    return row;
  },
  /** Marque le moment d'une action d'engagement (tache cochee / discipline validee). */
  async enregistrerAction() {
    const etat = await nudgeStateRepository.getOuCreer();
    await db.update(nudgeState).set({ lastActionAt: new Date() }).where(eq(nudgeState.id, etat.id));
  },
  async enregistrerNotification(message: string) {
    const etat = await nudgeStateRepository.getOuCreer();
    await db
      .update(nudgeState)
      .set({ lastNotifiedAt: new Date(), lastMessage: message })
      .where(eq(nudgeState.id, etat.id));
  },
};

/**
 * Abonnements Web Push. L'endpoint identifie l'appareil : un reabonnement
 * du meme navigateur remplace la ligne au lieu d'en creer une seconde.
 */
export const pushSubscriptionsRepository = {
  async all() {
    return db.select().from(pushSubscriptions);
  },
  async enregistrer(input: { endpoint: string; p256dh: string; auth: string; libelle?: string | null }) {
    const [row] = await db
      .insert(pushSubscriptions)
      .values({
        endpoint: input.endpoint,
        p256dh: input.p256dh,
        auth: input.auth,
        libelle: input.libelle ?? null,
      })
      .onConflictDoUpdate({
        target: pushSubscriptions.endpoint,
        set: { p256dh: input.p256dh, auth: input.auth, libelle: input.libelle ?? null },
      })
      .returning();
    return row;
  },
  async supprimer(endpoint: string) {
    await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
  },
  async marquerSucces(endpoint: string) {
    await db
      .update(pushSubscriptions)
      .set({ lastSuccessAt: new Date() })
      .where(eq(pushSubscriptions.endpoint, endpoint));
  },
};
