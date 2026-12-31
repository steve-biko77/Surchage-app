import { decouper, lire, normaliser, VERBES, type Intention, type Jeton } from "./modele";
import { direDate, direJours, jourISO, lireTemps, plus, proche, type Quand } from "./temps";
import { premiersPas } from "./premiersPas";

/** Ce que l'acolyte propose. Rien n'est écrit tant que la personne n'a pas validé. */
export type Action = "tache" | "routine" | "objectif" | "idee" | "cocher" | "valider" | "deplacer" | "supprimer";
export type Proposition = {
  cle: string; action: Action; texte: string; choisie: boolean;
  date?: string; heure?: string | null; jours?: number[];
  /** Tâche ou discipline déjà existante concernée. */
  cible?: string; cibleTexte?: string;
  /** Clé d'une autre proposition du même lot (la routine d'un nouvel objectif). */
  lien?: string; objectifId?: string | null; objectifNom?: string;
  /** Créée puis cochée dans la foulée : la chose est déjà faite. */
  faite?: boolean; note?: string;
  /** La phrase d'origine, pour retenir une correction. */
  source?: string; duree?: number;
};
export type TacheConnue = { id: string; texte: string; date: string; heure: string | null; fait: boolean };
export type Contexte = {
  aujourdHui: string; taches: TacheConnue[];
  routines: { id: string; texte: string }[]; objectifs: { id: string; nom: string }[];
  disciplines: { id: string; nom: string; validee: boolean }[];
  /** Le dernier échange, et ce qui en a été fait. */
  fil: { propositions: Proposition[]; valide: boolean; crees: Record<string, string> } | null;
  /** Corrections retenues : « cette phrase-là, pour moi, c'est… ». */
  appris: { cle: string; genre: Genre }[];
};
export type Genre = "tache" | "routine" | "idee" | "cocher" | "rien";
export type Lecture = { intention: Intention; reponse: string; propositions: Proposition[]; /** Vrai si `propositions` remplace le lot en attente. */ remplace: boolean };

const VIDES = new Set("le la les l un une des du de d au aux a mon ma mes ton ta tes son sa ses je j ai m me s se en et pour sur avec chez dans ce cette ça ca min minutes h fait faire faite est tache routine seance".split(" "));
const SENS = [["courir", "course", "footing", "running", "jogging"], ["sport", "salle", "muscu", "musculation", "entrainement", "entrainer", "gym"], ["courses", "supermarche"], ["lire", "lecture", "livre", "pages", "page"], ["mediter", "meditation"], ["reviser", "revision", "revisions", "etudier"], ["eau", "hydratation"], ["nager", "natation", "piscine"], ["dentiste", "dentaire"], ["medecin", "docteur"], ["linge", "lessive"], ["trading", "trades"], ["payer", "paiement"], ["etirement", "etirements"]];
const famille = new Map(SENS.flatMap((g) => g.map((m) => [m, `~${g[0]}`] as const)));
const infinitif = (m: string) => VERBES[m] ?? (m.length > 4 ? VERBES[Object.keys(VERBES).find((v) => v.length > 4 && proche(m, v)) ?? ""] : undefined);
const estVerbe = (m: string) => /(er|ir|re|oir)$/.test(m);
/** Les mots qui portent le sens, ramenés à une même forme. */
export function sens(texte: string): string[] {
  return decouper(texte).map((j) => j.mot).filter((m) => /[a-z]/.test(m) && !VIDES.has(m)).map((m) => {
    const v = VERBES[m] ? normaliser(VERBES[m]).replace(/^m'|^me /, "").split(" ")[0] : m;
    return famille.get(v) ?? famille.get(m) ?? (v.length > 4 ? v.replace(/(s|x)$/, "") : v);
  }).filter((m) => !VIDES.has(m));
}
const poids = (m: string) => (m.startsWith("~") ? 1 : estVerbe(m) ? 0.45 : 1);
export function ressemblance(a: string, b: string): number {
  const x = [...new Set(sens(a))], y = [...new Set(sens(b))]; if (!x.length || !y.length) return 0;
  const S = (l: string[]) => l.reduce((s, m) => s + poids(m), 0), communs = x.filter((m) => y.some((n) => m === n || (m.length > 4 && proche(m, n)))), c = S(communs);
  if (!c) return 0;
  // Un verbe seul en commun (« appeler ») ne suffit pas si les deux parlent d'autre chose.
  if (communs.every((m) => !m.startsWith("~") && estVerbe(m)) && x.some((m) => poids(m) === 1) && y.some((m) => poids(m) === 1)) return 0.2;
  return (c / Math.min(S(x), S(y))) * 0.6 + ((2 * c) / (S(x) + S(y))) * 0.4;
}
const majuscule = (s: string) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);

/** « appelé la banque », « j'appelle la banque » → « Appeler la banque ». */
function titre(texte: string, jetons: Jeton[]): string {
  let i = 0; const m = jetons.map((j) => j.mot);
  if ((m[0] === "m" || m[0] === "s" || m[0] === "d") && m[1] === "'") i = 2; else if (m[0] === "me") i = 1;
  const v = m[i] && !(estVerbe(m[i]) && !VERBES[m[i]]) ? infinitif(m[i]) : undefined, brut = texte.slice(jetons[0].debut, jetons.at(-1)!.fin).replace(/\s+/g, " ").trim();
  if (!v || (i === 0 && jetons.length > 1 && m[1] === "de" && !VERBES[m[0]])) return majuscule(brut);
  const suite = texte.slice(jetons[i].fin, jetons.at(-1)!.fin).replace(/\s+/g, " ");
  return majuscule((v + suite).trim());
}

type Morceau = { genre: "T" | "F" | "P" | "I"; a: number; b: number; quand: string[] };
function morceaux(jetons: Jeton[], tags: string[]): Morceau[] {
  const M: Morceau[] = [], groupes: [number, number][] = [], etiquetees = (x: number, y: number) => tags.slice(x, y).includes("W");
  // « sauf le week-end » appartient au rythme annoncé juste avant.
  jetons.forEach((j, i) => { if (j.mot === "sauf") for (let k = i; k < Math.min(jetons.length, i + 6); k++) if (/^(week|weekend|end|dimanche|samedi)$/.test(jetons[k].mot)) for (let z = i; z <= k; z++) tags[z] = "W"; });
  tags.forEach((t, i) => {
    if (t === "W") { const g = groupes.at(-1); if (g && g[1] === i - 1) g[1] = i; else groupes.push([i, i]); return; }
    if (t === "O") return;
    const genre = t[1] as Morceau["genre"], d = M.at(-1);
    if (t[0] === "I" && d && d.genre === genre && d.b === i - 1) d.b = i; else if (/[a-z0-9]/.test(jetons[i].mot)) M.push({ genre, a: i, b: i, quand: [] });
  });
  // Un même geste coupé en deux par le réseau se recolle ; un reste sans contenu tombe.
  const liant = /^(de|du|d|des|la|le|les|l|'|a|au|un|une|mon|ma|mes|par)$/;
  for (let i = 1; i < M.length; i++) { const x = M[i - 1], y = M[i], entre = jetons.slice(x.b + 1, y.a); if (entre.length <= 2 && entre.every((j) => liant.test(j.mot)) && (!entre.length || x.genre === y.genre) && !etiquetees(x.b + 1, y.a)) { x.b = y.b; M.splice(i--, 1); } }
  for (let i = M.length - 1; i >= 0; i--) if (!jetons.slice(M[i].a, M[i].b + 1).some((j) => j.mot.length > 1 && !VIDES.has(j.mot) && !/^(que|qeu|qui|je|tu|il|on|ferai|ferais|fais)$/.test(j.mot))) M.splice(i, 1);
  // « l'entretien de mardi » : le jour fait partie du nom, ce n'est pas une échéance.
  for (const m of M) if (/^(de|du)$/.test(jetons[m.b].mot)) { const g = groupes.findIndex(([a]) => a === m.b + 1); if (g >= 0) m.b = groupes.splice(g, 1)[0][1]; else if (m.b > m.a) m.b--; }
  const coupe = (x: number, y: number) => jetons.slice(x, y).some((j) => /^([,;.!\n]|et|puis|ensuite|apres|mais)$/.test(j.mot));
  let porte: string[] | null = null;
  const debuts = new Map<Morceau, string[]>();
  for (const [a, b] of groupes) {
    const mots = jetons.slice(a, b + 1).map((j) => j.mot), avant = M.filter((m) => m.b < a).at(-1), apres = M.find((m) => m.a > b);
    const pour = !avant ? apres : !apres ? avant : coupe(avant.b + 1, a) && !coupe(b + 1, apres.a) ? apres : avant;
    if (!pour) continue; pour.quand.push(...mots); if (pour === apres) debuts.set(pour, mots);
  }
  // « Demain je dois X et Y » : le jour annoncé en tête vaut pour la suite.
  for (const m of M) { if (debuts.has(m)) porte = debuts.get(m)!; else if (m.quand.length) porte = null; else if (porte && (m.genre === "T" || m.genre === "F")) m.quand = porte.filter((x) => !/\d/.test(x)); }
  return M;
}

const RANGS: [RegExp, number][] = [[/\b(premiere?|1|1ere)\b/, 0], [/\b(deuxieme|seconde?|2|2e)\b/, 1], [/\b(troisieme|3)\b/, 2]];
function viser(texte: string, lot: Proposition[]): Proposition | undefined {
  const t = normaliser(texte); for (const [r, i] of RANGS) if (r.test(t) && !/\d ?h/.test(t)) return lot[i];
  if (/derni/.test(t)) return lot.at(-1);
  const [m] = lot.map((p) => ({ p, s: ressemblance(texte, p.texte) })).sort((a, b) => b.s - a.s); return m && m.s > 0.5 ? m.p : undefined;
}
const compter = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function repondre(texte: string, q: Quand, ctx: Contexte): string {
  const t = normaliser(texte), date = q.date ?? ctx.aujourdHui, jour = direDate(date, ctx.aujourdHui);
  if (/(sais|peux) faire|comment (ca|tu) marche/.test(t)) return "Écris-moi comme à un ami : ce que tu dois faire, ce que tu veux apprendre, ou ta journée. Je crée, j’organise et je coche, une fois que tu as validé.";
  if (/routine/.test(t)) return ctx.routines.length ? `Tes routines : ${ctx.routines.map((r) => r.texte).join(", ")}.` : "Tu n’as pas encore de routine.";
  const precis = ctx.taches.map((x) => ({ x, s: ressemblance(texte, x.texte) })).filter((x) => x.s > 0.75).sort((a, b) => b.s - a.s)[0]?.x;
  if (precis) return `« ${precis.texte} » : ${precis.fait ? "c’est fait" : `pas encore, c’est prévu ${direDate(precis.date, ctx.aujourdHui)}${precis.heure ? ` à ${precis.heure}` : ""}`}.`;
  const disc = ctx.disciplines.find((d) => ressemblance(texte, d.nom) > 0.75); if (disc) return `${disc.nom} : ${disc.validee ? "validée aujourd’hui" : "pas encore aujourd’hui"}.`;
  if (/j'? ?ai fait quoi|que j'? ?ai fait/.test(t)) { const f = ctx.taches.filter((x) => x.fait && x.date === date), d = ctx.disciplines.filter((x) => x.validee); return f.length + d.length ? `Fait ${jour} : ${[...d.map((x) => x.nom), ...f.map((x) => x.texte)].join(", ")}.` : `Rien de coché ${jour} pour l’instant.`; }
  const reste = ctx.taches.filter((x) => !x.fait && (date === ctx.aujourdHui ? x.date <= date : x.date === date)).sort((a, b) => (a.heure ?? "99").localeCompare(b.heure ?? "99"));
  if (!reste.length) return `Rien de prévu ${jour}. Tu peux souffler, ou me donner une idée.`;
  if (/commence/.test(t)) return `Commence par « ${reste[0].texte} »${reste[0].heure ? `, prévu à ${reste[0].heure}` : ""}.`;
  return `${majuscule(jour)}, il y a ${compter(reste.length, "chose")} : ${reste.slice(0, 6).map((x) => x.texte + (x.heure ? ` (${x.heure})` : "")).join(", ")}${reste.length > 6 ? "…" : ""}.`;
}

export function comprendre(texte: string, ctx: Contexte): Lecture {
  const jetons = decouper(texte), { etiquettes, intention, certitude } = lire(jetons), fin = (o: Partial<Lecture>): Lecture => ({ intention, reponse: "", propositions: [], remplace: false, ...o });
  const M = morceaux(jetons, etiquettes), mots = jetons.map((j) => j.mot), W = mots.filter((_, i) => etiquettes[i] === "W"), fil = ctx.fil;
  const attente = fil && !fil.valide ? fil.propositions : [];

  if (intention === "question" && !(M.length && certitude < 0.7)) return fin({ reponse: repondre(texte, lireTemps(W, ctx.aujourdHui), ctx) });

  if (intention === "retire") {
    if (attente.length) {
      if (/\b(tout|les deux|ca)\b/.test(normaliser(texte)) && !viser(texte, attente)) return fin({ remplace: true, reponse: "D’accord, j’oublie." });
      const p = viser(texte, attente) ?? (attente.length === 1 ? attente[0] : undefined); if (p) return fin({ remplace: true, propositions: attente.filter((x) => x !== p), reponse: `J’enlève « ${p.texte} ».` });
    }
    const cree = fil?.valide ? viser(texte, fil.propositions) ?? (/\b(ca|cette)\b/.test(normaliser(texte)) ? fil.propositions.at(-1) : undefined) : undefined, id = cree && fil!.crees[cree.cle];
    const t = (id && ctx.taches.find((x) => x.id === id)) || ctx.taches.filter((x) => !x.fait).map((x) => ({ x, s: ressemblance(texte.replace(/^\s*\S+/, ""), x.texte) })).filter((x) => x.s > 0.55).sort((a, b) => b.s - a.s)[0]?.x;
    if (t) return fin({ reponse: "Je la supprime ?", propositions: [{ cle: "s0", action: "supprimer", texte: t.texte, cible: t.id, choisie: true, date: t.date }] });
    return fin({ reponse: "Je n’ai pas trouvé laquelle. Donne-moi son nom." });
  }

  // Un message qui n'apporte qu'un moment (« plutôt demain », « 15 min par jour ») parle du sujet d'avant.
  const suite = intention === "corrige" || (!M.length && W.length > 0);
  if (suite && fil?.propositions.length) {
    const temps = W.length ? W : mots, q = lireTemps(temps, ctx.aujourdHui), vide = !q.date && !q.heure && !q.jours && !q.duree;
    if (vide && !M.length) return fin({ reponse: "Tu veux la changer pour quand ?" });
    if (!vide) {
      const lot = fil.propositions, but = viser(texte, lot) ?? lot.find((p) => (q.jours || q.duree) && p.action === "routine") ?? [...lot].reverse().find((p) => p.choisie && (p.action === "tache" || p.action === "routine")) ?? lot.at(-1)!;
      const change: Proposition = { ...but, choisie: true, date: q.date ?? but.date, heure: q.heure ?? but.heure, duree: q.duree ?? but.duree };
      if (q.jours) { change.action = "routine"; change.jours = q.jours; delete change.date; } else if (q.date && but.action === "routine") { change.action = "tache"; delete change.jours; }
      if (q.duree) change.texte = `${but.texte.replace(/,? \d+ min$/, "")}, ${q.duree} min`;
      const dit = quandDit(change, ctx.aujourdHui);
      if (!fil.valide) return fin({ remplace: true, propositions: lot.map((p) => (p === but ? change : p)), reponse: `C’est noté : ${dit}.` });
      const id = fil.crees[but.cle];
      if (id && but.action === "tache" && change.action === "tache") return fin({ reponse: "Je la déplace ?", propositions: [{ ...change, cle: "d0", action: "deplacer", cible: id }] });
      return fin({ reponse: `Je l’ajoute, ${dit} ?`, propositions: [{ ...change, cle: "r0" }] });
    }
  }

  const P: Proposition[] = []; let n = 0; const cle = () => `p${n++}`;
  for (const m of M) {
    const js = jetons.slice(m.a, m.b + 1); while (js.length > 1 && !/[a-z0-9]/.test(js.at(-1)!.mot)) js.pop();
    const source = js.map((j) => j.mot).join(" "), q = lireTemps(m.quand, ctx.aujourdHui), nom = titre(texte, js), memo = ctx.appris.find((x) => ressemblance(x.cle, source) > 0.92)?.genre;
    if (memo === "rien" || source.length < 2) continue;
    let genre = memo ? ({ tache: "T", routine: "T", idee: "I", cocher: "F" } as const)[memo] : m.genre;
    if (memo === "routine" && !q.jours) q.jours = [1, 2, 3, 4, 5, 6, 7];
    if (genre === "P" && q.jours) genre = "T";
    const objectif = ctx.objectifs.map((o) => ({ o, s: ressemblance(o.nom, nom) })).filter((x) => x.s > 0.6).sort((a, b) => b.s - a.s)[0]?.o, lie = objectif ? { objectifId: objectif.id, objectifNom: objectif.nom } : {};

    if (genre === "F") {
      const jour = q.date && q.date <= ctx.aujourdHui ? q.date : ctx.aujourdHui, prises = new Set(P.map((p) => p.cible));
      const d = ctx.disciplines.filter((x) => !prises.has(x.id)).map((x) => ({ x, s: ressemblance(x.nom, nom) })).sort((a, b) => b.s - a.s)[0], t = ctx.taches.filter((x) => !x.fait && !prises.has(x.id)).map((x) => ({ x, s: ressemblance(x.texte, nom) - (x.date > ctx.aujourdHui ? 0.08 : 0) })).sort((a, b) => b.s - a.s)[0];
      if (t && t.s > 0.55) P.push({ cle: cle(), action: "cocher", texte: t.x.texte, cible: t.x.id, choisie: true, source, date: t.x.date });
      if (d && d.s > 0.55 && jour === ctx.aujourdHui) { if (!d.x.validee) P.push({ cle: cle(), action: "valider", texte: d.x.nom, cible: d.x.id, choisie: true, source }); else if (!(t && t.s > 0.55)) continue; }
      if (!(t && t.s > 0.55) && !(d && d.s > 0.55 && jour === ctx.aujourdHui)) {
        if (ctx.taches.some((x) => x.fait && x.date >= plus(ctx.aujourdHui, -1) && ressemblance(x.texte, nom) > 0.7)) continue;
        P.push({ cle: cle(), action: "tache", texte: nom, date: jour, faite: true, choisie: true, source, note: "pas dans ta liste, je l’ajoute déjà cochée", ...lie });
      }
    } else if (genre === "I") P.push({ cle: cle(), action: "idee", texte: majuscule(texte.slice(js[0].debut, js.at(-1)!.fin)), choisie: true, source });
    else if (genre === "P") {
      const pas = premiersPas(js.map((j) => j.mot), texte.slice(js[0].debut, js.at(-1)!.fin)), o = cle();
      if (!objectif) P.push({ cle: o, action: "objectif", texte: majuscule(pas.objectif), choisie: true, source });
      const lien = objectif ? lie : { lien: o };
      P.push({ cle: cle(), action: "tache", texte: pas.tache, date: q.date && q.date > ctx.aujourdHui ? q.date : ctx.aujourdHui, choisie: true, source, ...lien });
      if (pas.routine) P.push({ cle: cle(), action: "routine", texte: pas.routine, jours: pas.jours, choisie: false, source, ...lien });
    } else {
      const heures = m.quand.filter((x) => /^\d{1,2}[h:]/.test(x));
      // Deux rendez-vous distincts (« mardi à 9h et jeudi à 11h »), pas un rythme.
      if (q.jours && heures.length > 1 && heures.length === q.jours.length && !m.quand.some((x) => /^(tous|chaque|toutes)$|dis$/.test(x))) {
        let bout: string[] = [];
        for (const x of m.quand) { bout.push(x); if (!heures.includes(x)) continue; const k = lireTemps(bout, ctx.aujourdHui); P.push({ cle: cle(), action: "tache", texte: nom, date: k.date ?? ctx.aujourdHui, heure: k.heure ?? null, choisie: true, source, ...lie }); bout = []; }
        continue;
      }
      if (q.jours) {
        const deja = ctx.routines.find((r) => ressemblance(r.texte, nom) > 0.85);
        P.push({ cle: cle(), action: "routine", texte: nom, jours: q.jours, heure: q.heure ?? null, choisie: !deja, source, note: deja && `tu as déjà la routine « ${deja.texte} »`, ...lie });
      } else {
        const date = q.date && q.date >= ctx.aujourdHui ? q.date : ctx.aujourdHui, deja = ctx.taches.find((x) => !x.fait && x.date === date && ressemblance(x.texte, nom) > 0.85);
        P.push({ cle: cle(), action: "tache", texte: nom, date, heure: q.heure ?? null, choisie: !deja, source, note: deja && "déjà dans ta liste", ...lie });
      }
    }
  }
  if (P.length) { const f = P.filter((p) => p.faite || p.action === "cocher" || p.action === "valider").length; return fin({ intention: "contenu", propositions: P, reponse: f === P.length ? (f > 1 ? `Belle avancée. ${f} choses à cocher :` : "Bien joué. Je coche ?") : f ? "Voilà ce que j’ai compris :" : P.some((p) => p.action === "objectif") ? "Beau projet. Pour commencer :" : "Voilà ce que je te propose :" }); }
  if (suite) return fin({ reponse: "Tu parles de quoi exactement ? Je n’ai rien en attente." });
  const t = normaliser(texte);
  return fin({ intention: "rien", reponse: /merci/.test(t) ? "Avec plaisir." : /^(salut|bonjour|hello|coucou|yo|hey|bonsoir)/.test(t) ? "Salut. Qu’est-ce qu’on avance aujourd’hui ?" : M.length || /(faut|dois|penser)/.test(t) ? "Je n’ai rien à te proposer là-dessus. Dis-le autrement ?" : /(creve|fatigu|stress|dors mal|mal dormi|dur|galere|bof|mal a)/.test(t) ? "Ça arrive. On peut garder une seule chose pour aujourd’hui, si tu veux." : "Bien reçu. Rien à noter là-dedans." });
}

export function quandDit(p: Proposition, aujourdHui: string): string {
  const h = p.heure ? ` à ${p.heure.replace(":", "h").replace(/h00$/, "h")}` : "";
  return p.jours ? direJours(p.jours) + h : p.date ? direDate(p.date, aujourdHui) + h : h.trim();
}
export { jourISO };
