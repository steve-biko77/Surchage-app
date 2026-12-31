/** Les mots de temps (« demain 18h », « tous les lundis ») deviennent une date, une heure ou un rythme. */
export type Quand = { date?: string; heure?: string; jours?: number[]; duree?: number };
const JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
const NOMBRES: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, dix: 10, quinze: 15, vingt: 20, trente: 30 };
const RYTHMES = [[], [1], [2, 5], [1, 3, 5], [1, 2, 4, 6], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, 7]];
export const TOUS = [1, 2, 3, 4, 5, 6, 7];

export const plus = (iso: string, n: number) => { const [a, m, j] = iso.split("-").map(Number); return new Date(Date.UTC(a, m - 1, j + n)).toISOString().slice(0, 10); };
export const jourISO = (iso: string) => { const [a, m, j] = iso.split("-").map(Number); return new Date(Date.UTC(a, m - 1, j)).getUTCDay() || 7; };
/** Au plus une faute (lettre changée, ajoutée, oubliée ou deux lettres inversées). */
export function proche(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const A = a.slice(i), Z = b.slice(i);
  return A.slice(1) === Z.slice(1) || A.slice(1) === Z || A === Z.slice(1) || (A[0] === Z[1] && A[1] === Z[0] && A.slice(2) === Z.slice(2));
}
const redresser = (m: string) => {
  if (/^(dem|main|dmain|demin)$/.test(m)) return "demain"; if (/^(ojd|aujourdhui|auj)$/.test(m)) return "aujourd"; if (/^(ts|tts)$/.test(m)) return "tous"; if (m === "aprem") return "midi_"; if (m === "weekend" || m === "we") return "week";
  if (/^\d|^mar(s|di)$/.test(m)) return m;
  const s = m.replace(/s$/, ""); for (const j of [...JOURS, "demain", "chaque", "semaine", "matin", "aujourd", ...MOIS]) if (proche(s, j) && m[0] === j[0]) return m.endsWith("s") && JOURS.includes(j) ? `${j}s` : j;
  return m;
};
const iso = (a: number, m: number, j: number) => { const d = new Date(Date.UTC(a, m - 1, j)); return d.getUTCMonth() === m - 1 ? d.toISOString().slice(0, 10) : undefined; };

export function lireTemps(mots: string[], aujourdHui: string): Quand {
  const w = mots.map(redresser), t = ` ${w.join(" ")} `, q: Quand = {}, [A, M, J] = aujourdHui.split("-").map(Number), auj = jourISO(aujourdHui);
  // Heure
  const h = t.match(/ (\d{1,2})[h:](\d{0,2}) /) ?? t.match(/ (\d{1,2}) : (\d{2}) /) ?? t.match(/ (\d{1,2}) heures?( \d{2})? /);
  const seul = t.match(/(?: a| vers| pour| avant) (\d{1,2}) $/) && !/ le \d/.test(t) ? t.match(/ (\d{1,2}) $/) : null;
  if (h && +h[1] < 24 && !(+(h[2] || 0) > 59)) { if (+h[1] >= 5 || /( a| vers| avant| pour) \d/.test(t)) q.heure = `${h[1].padStart(2, "0")}:${(h[2] || "0").trim().padStart(2, "0")}`; else q.duree = +h[1] * 60 + +(h[2] || 0); }
  else if (seul && +seul[1] > 4 && +seul[1] < 24) q.heure = `${seul[1].padStart(2, "0")}:00`;
  else if (/ (a|avant|pour|vers) midi /.test(t)) q.heure = "12:00";
  const d = t.match(/ (\d+|une?|deux|trois|cinq|dix|quinze|vingt|trente) (min|mn|minutes?|minute) /) ; if (d) q.duree = +d[1] || NOMBRES[d[1]];
  if (/ demi (- )?heure /.test(t)) q.duree = 30; else if (/ une heure /.test(t)) q.duree = 60;
  // Rythme
  const cites = JOURS.map((j, i) => (t.includes(` ${j} `) || t.includes(` ${j}s `) ? i + 1 : 0)).filter(Boolean), fois = t.match(/ (\d|une?|deux|trois|quatre|cinq|six) fois (par|\/|la) semaine /);
  if (/ sauf (le |les )?week /.test(t)) q.jours = [1, 2, 3, 4, 5];
  else if (fois) q.jours = RYTHMES[Math.min(7, +fois[1] || NOMBRES[fois[1]] || 1)];
  else if (/ (du )?lundi au vendredi | en semaine /.test(t)) q.jours = [1, 2, 3, 4, 5];
  else if (/ (tous|toutes|chaque|quotidien\w*) /.test(t) || cites.length > 1 || JOURS.some((j) => t.includes(` ${j}s `))) q.jours = cites.length ? cites : / week /.test(t) ? [6, 7] : / semaines? /.test(t) ? [1] : TOUS;
  if (q.jours) return q;
  // Date
  const dans = t.match(/ dans (\d+|une?|deux|trois|quatre|cinq|six|sept|dix|quinze) (jours?|semaines?|mois) /), mois = t.match(new RegExp(` (\\d{1,2})(?: er)? (${MOIS.join("|")}) `)), barre = t.match(/ (\d{1,2}) [/-] (\d{1,2}) /), le = t.match(/ (?:le|avant le|pour le) (\d{1,2}) /);
  const futur = (m: number, j: number) => { const x = iso(A, m, j); return x && x < aujourdHui ? iso(A + 1, m, j) : x; };
  if (/ apres - demain | apres demain /.test(t)) q.date = plus(aujourdHui, 2);
  else if (/ demain /.test(t)) q.date = plus(aujourdHui, 1);
  else if (/ avant - hier | avant hier /.test(t)) q.date = plus(aujourdHui, -2);
  else if (/ hier /.test(t)) q.date = plus(aujourdHui, -1);
  else if (dans) { const n = +dans[1] || NOMBRES[dans[1]]; q.date = dans[2].startsWith("mois") ? iso(A + Math.floor((M - 1 + n) / 12), ((M - 1 + n) % 12) + 1, Math.min(J, 28)) : plus(aujourdHui, n * (dans[2].startsWith("s") ? 7 : 1)); }
  else if (mois) q.date = futur(MOIS.indexOf(mois[2]) + 1, +mois[1]);
  else if (barre && +barre[2] <= 12) q.date = futur(+barre[2], +barre[1]);
  else if (cites.length) q.date = plus(aujourdHui, (cites[0] - auj + 7) % 7 || (/ ce /.test(t) ? 0 : 7));
  else if (le) q.date = iso(A, M, +le[1])! >= aujourdHui ? iso(A, M, +le[1]) : iso(M === 12 ? A + 1 : A, (M % 12) + 1, +le[1]);
  else if (/ fin de (la )?semaine /.test(t)) q.date = plus(aujourdHui, 7 - auj);
  else if (/ semaine prochaine /.test(t)) q.date = plus(aujourdHui, 8 - auj);
  else if (/ week /.test(t)) q.date = plus(aujourdHui, (auj <= 6 ? 6 - auj : 0) + (/ prochain /.test(t) ? 7 : 0));
  else if (/ mois prochain /.test(t)) q.date = iso(M === 12 ? A + 1 : A, (M % 12) + 1, 1);
  else if (/ (aujourd|soir|matin|maintenant|midi_|apres|tout a l) /.test(t)) q.date = aujourdHui;
  return q;
}

export function direJours(jours: number[]): string {
  if (jours.length === 7) return "tous les jours"; if (jours.join() === "1,2,3,4,5") return "en semaine"; if (jours.join() === "6,7") return "le week-end";
  const n = jours.map((j) => JOURS[j - 1]); return `chaque ${n.length > 1 ? `${n.slice(0, -1).join(", ")} et ${n.at(-1)}` : n[0]}`;
}
export function direDate(date: string, aujourdHui: string): string {
  const e = Math.round((Date.parse(date) - Date.parse(aujourdHui)) / 864e5); if (e === 0) return "aujourd’hui"; if (e === 1) return "demain"; if (e === -1) return "hier";
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}
