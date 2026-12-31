import { readFileSync } from "node:fs";
import { comprendre, type Contexte, type Proposition } from "../lib/agent/comprendre";
import { normaliser } from "../lib/agent/modele";
const ctx: Contexte = { aujourdHui: "2026-12-31", taches: [], routines: [], objectifs: [], disciplines: [], fil: null, appris: [] };
const genre = (p: Proposition) => (p.action === "routine" ? "R" : p.action === "idee" ? "I" : p.faite ? "F" : p.action === "objectif" ? "P" : "T");
let bon = 0, n = 0;
for (const l of readFileSync(process.argv[2], "utf8").trim().split("\n")) {
  const [t, x] = l.split(" | "), r = comprendre(t, ctx); let ok: boolean;
  const P = r.propositions.filter((p) => !(p.lien)), vu = P.map((p) => `${genre(p)}:${p.texte}${p.date && p.date !== ctx.aujourdHui ? ` @${p.date}` : ""}${p.heure ? ` ${p.heure}` : ""}${p.jours ? ` [${p.jours.join("")}]` : ""}`);
  if (["corrige", "retire", "question"].includes(x)) ok = r.intention === x; else if (x === "rien" || x === "-") ok = !P.length && !["corrige", "retire", "question"].includes(r.intention);
  else { const att = x.split(" ; ").map((a) => a.split(" ")); ok = att.length === P.length && att.every(([g, m]) => P.some((p) => genre(p) === g && normaliser(`${p.texte} ${p.source ?? ""}`).includes(m))); }
  n++; if (ok) bon++; if (!ok || process.argv[3]) console.log(ok ? "  " : "✗ ", t, "→", r.intention, vu.join(" | "), ok ? "" : `   (attendu ${x})`);
}
console.log(`${bon}/${n} = ${Math.round((bon / n) * 100)} %`);
