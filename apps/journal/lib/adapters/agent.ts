import { desc, gte, or, eq, and, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { agentAppris, agentEchanges, taches } from "@/lib/db/schema";
import { disciplinesRepository, ideesRepository, joursValidesRepository, objectifsRepository, tachesRecurrentesRepository, tachesRepository } from "./repositories";
import type { Contexte, Genre, Proposition } from "@/lib/agent/comprendre";
import { plus } from "@/lib/agent/temps";
import { DependanceError } from "@/lib/domain/dependances";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, DATE = /^\d{4}-\d{2}-\d{2}$/, HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const GENRES: Genre[] = ["tache", "routine", "idee", "cocher", "rien"];
const id = (x: unknown) => (typeof x === "string" && UUID.test(x) ? x : null);
const mots = (x: unknown, n = 300) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, n) : "");

/** De quoi défaire exactement ce qui vient d'être fait. */
export type Geste =
  | { fait: "tache" | "routine" | "objectif" | "idee"; id: string }
  | { fait: "cocher" | "valider"; id: string }
  | { fait: "deplacer"; id: string; date: string; heure: string | null }
  | { fait: "supprimer"; date: string; texte: string; heure: string | null; objectifId: string | null; disciplineId: string | null };

export async function contexteAgent(aujourdHui: string): Promise<Contexte> {
  const [t, routines, objectifs, disciplines, validees, [fil], appris] = await Promise.all([
    // Tout ce qui reste à faire, et ce qui a été fait ces derniers jours.
    db.select().from(taches).where(and(eq(taches.ignoree, false), or(eq(taches.fait, false), gte(taches.date, plus(aujourdHui, -7))))),
    tachesRecurrentesRepository.actives(), objectifsRepository.all(), disciplinesRepository.all(), joursValidesRepository.disciplinesValideesLe(aujourdHui),
    db.select().from(agentEchanges).orderBy(desc(agentEchanges.createdAt)).limit(1), db.select().from(agentAppris).orderBy(desc(agentAppris.updatedAt)).limit(300),
  ]);
  return {
    aujourdHui, taches: t.map(({ id, texte, date, heure, fait }) => ({ id, texte, date, heure, fait })),
    routines: routines.map(({ id, texte }) => ({ id, texte })), objectifs: objectifs.map(({ id, nom }) => ({ id, nom })),
    disciplines: disciplines.map((d) => ({ id: d.id, nom: d.nom, validee: validees.includes(d.id) })),
    fil: fil ? { propositions: fil.propositions as Proposition[], valide: true, crees: fil.crees as Record<string, string> } : null,
    appris: appris.map((a) => ({ cle: a.cle, genre: a.genre as Genre })),
  };
}

export async function appliquer(texte: string, propositions: Proposition[], aujourdHui: string) {
  const crees: Record<string, string> = {}, gestes: Geste[] = [], erreurs: string[] = [];
  const date = (x: unknown) => (typeof x === "string" && DATE.test(x) && !Number.isNaN(Date.parse(x)) ? x : aujourdHui), heure = (x: unknown) => (typeof x === "string" && HEURE.test(x) ? x : null);
  for (const p of propositions) {
    const nom = mots(p.texte), cible = id(p.cible);
    try {
      const objectifId = (p.lien && crees[p.lien]) || (id(p.objectifId) && (await objectifsRepository.parId(p.objectifId!)) ? p.objectifId! : null);
      if (p.action === "objectif" && nom) { const o = await objectifsRepository.create({ nom, type: "temps", disciplineId: null }); crees[p.cle] = o.id; gestes.push({ fait: "objectif", id: o.id }); }
      else if (p.action === "tache" && nom) {
        const t = await tachesRepository.create({ date: date(p.date), texte: nom, heure: heure(p.heure), objectifId }); crees[p.cle] = t.id; gestes.push({ fait: "tache", id: t.id });
        if (p.faite) await tachesRepository.toggleFait(t.id);
      } else if (p.action === "routine" && nom) {
        const jours = [...new Set((Array.isArray(p.jours) ? p.jours : []).filter((j) => Number.isInteger(j) && j >= 1 && j <= 7))].sort(), chaque = !jours.length || jours.length === 7;
        const r = await tachesRecurrentesRepository.create({ texte: nom, frequence: chaque ? "journaliere" : "hebdomadaire", joursSemaine: chaque ? [] : jours, heure: heure(p.heure), objectifId }); crees[p.cle] = r.id; gestes.push({ fait: "routine", id: r.id });
      } else if (p.action === "idee" && nom) { const i = await ideesRepository.creer(nom); crees[p.cle] = i.id; gestes.push({ fait: "idee", id: i.id }); }
      else if (cible && (p.action === "cocher" || p.action === "deplacer" || p.action === "supprimer")) {
        const t = await tachesRepository.parId(cible); if (!t) { erreurs.push(`« ${nom} » n’existe plus.`); continue; }
        if (p.action === "cocher") { if (!t.fait) { await tachesRepository.toggleFait(cible); gestes.push({ fait: "cocher", id: cible }); } }
        else if (p.action === "deplacer") { await tachesRepository.deplacer(cible, date(p.date), heure(p.heure)); gestes.push({ fait: "deplacer", id: cible, date: t.date, heure: t.heure }); }
        else { await tachesRepository.delete(cible); gestes.push({ fait: "supprimer", date: t.date, texte: t.texte, heure: t.heure, objectifId: t.objectifId, disciplineId: t.disciplineId }); }
        crees[p.cle] = cible;
      } else if (cible && p.action === "valider" && (await disciplinesRepository.parId(cible))) {
        if (!(await joursValidesRepository.estValide(cible, aujourdHui))) { await joursValidesRepository.definir(cible, aujourdHui, true); gestes.push({ fait: "valider", id: cible }); }
      }
    } catch (e) { if (!(e instanceof DependanceError)) console.error("Acolyte :", e instanceof Error ? e.message : e); erreurs.push(e instanceof DependanceError ? `« ${nom} » : ${e.message}` : `« ${nom} » n’a pas pu être enregistrée.`); }
  }
  if (gestes.length) {
    await db.insert(agentEchanges).values({ texte: mots(texte, 4000), propositions, crees });
    // La mémoire reste courte : les vingt derniers échanges suffisent au contexte.
    await db.execute(sql`delete from agent_echanges where id not in (select id from agent_echanges order by created_at desc limit 20)`);
  }
  return { crees, gestes, erreurs };
}

export async function defaire(gestes: Geste[], aujourdHui: string) {
  for (const g of [...gestes].reverse()) {
    if (g.fait === "supprimer") { if (mots(g.texte) && DATE.test(g.date)) await tachesRepository.create({ date: g.date, texte: mots(g.texte), heure: HEURE.test(g.heure ?? "") ? g.heure : null, objectifId: id(g.objectifId), disciplineId: id(g.disciplineId) }); continue; }
    if (!id(g.id)) continue;
    if (g.fait === "tache") { const t = await tachesRepository.parId(g.id); if (t?.fait) await tachesRepository.toggleFait(g.id); await tachesRepository.delete(g.id); }
    else if (g.fait === "routine") { await db.delete(taches).where(and(eq(taches.tacheRecurrenteId, g.id), eq(taches.fait, false))); await tachesRecurrentesRepository.delete(g.id); }
    else if (g.fait === "objectif") await objectifsRepository.delete(g.id);
    else if (g.fait === "idee") await ideesRepository.supprimer(g.id);
    else if (g.fait === "cocher") { const t = await tachesRepository.parId(g.id); if (t?.fait) await tachesRepository.toggleFait(g.id); }
    else if (g.fait === "valider") await joursValidesRepository.definir(g.id, aujourdHui, false);
    else if (g.fait === "deplacer" && DATE.test(g.date)) await tachesRepository.deplacer(g.id, g.date, HEURE.test(g.heure ?? "") ? g.heure : null);
  }
  await db.execute(sql`delete from agent_echanges where id = (select id from agent_echanges order by created_at desc limit 1)`);
}

export async function retenir(lecons: { cle: unknown; genre: unknown }[]) {
  for (const l of lecons.slice(0, 20)) {
    const cle = mots(l.cle, 200).toLowerCase(); if (cle.length < 3 || !GENRES.includes(l.genre as Genre)) continue;
    await db.insert(agentAppris).values({ cle, genre: l.genre as Genre }).onConflictDoUpdate({ target: agentAppris.cle, set: { genre: l.genre as Genre, updatedAt: new Date() } });
  }
}
export async function oublier() { await db.delete(agentEchanges); await db.delete(agentAppris); }
