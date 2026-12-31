"""Fabrique donnees/entrainement.jsonl et donnees/reglage.jsonl. Usage : python donnees.py 40000"""
import json, re, sys, random
sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parent.parent))
import os; os.chdir(sys.path[0])  # gen.py lit verbes.txt a cote de lui
import gen
from affinage.commun import ICI, controler, norm
R = gen.R
VERBES = {k: v for k, v in json.load(open("../lib/agent/modele.json", encoding="utf8"))["verbes"].items()}
RYTHME = re.compile(r"\b(tous|toutes|chaque|quotidiennement|en semaine|fois par semaine|du lundi au)\b")

def titre(t):
    """« appelé la banque » -> « Appeler la banque »."""
    t = re.sub(r"\s+", " ", t).strip(); m = re.match(r"(?:(?:m'|s'|me )?)([^\W\d_]+)", t, re.I)
    if m and (v := VERBES.get(norm(m.group(1)))) and not re.match(r"(de|du|des)\b", t[m.end():].strip()): t = v + t[m.end():]
    return t[:1].upper() + t[1:]
def rythme(q): return bool(RYTHME.search(q)) or sum(j in q for j in gen.JOURS) > 1

def cible(segs):
    parts = [[]]
    for s in segs:
        if s[1] == "S": parts.append([])
        else: parts[-1].append(s)
    els, porte = [], ""
    for n, p in enumerate(parts):
        q = " ".join(s[0].strip() for s in p if s[1] == "W"); mien = [s for s in p if s[1] in "TFPI" and len(s[1]) == 1]; plus = " ".join(s[0] for s in p if s[1] == "T+")
        # « demain je dois X et Y » : le jour annonce en tete vaut pour la suite
        if n == 0 and q and p and p[0][1] == "W" and len(parts) > 1 and not re.search(r"\d", q): porte = q
        elif q: porte = ""
        for s in mien:
            g = {"T": "tache", "F": "fait", "P": "projet", "I": "idee"}[s[1]]; quand = q or (porte if g == "tache" else "")
            if g == "tache" and rythme(quand): g = "routine"
            els.append({"genre": g, "texte": titre(s[0] + (" " + plus if plus else "")), "quand": quand})
    return els

def salir(segs):
    """Le meme message, ecrit vite : abreviations, apostrophes oubliees, lettres inversees."""
    pt, ab, out = R.choice([0, 0, .05, .14]), R.random() < .4, ""
    for s in segs:
        t, l = s[0], s[1]
        if ab:
            for a, b in gen.AB:
                if a in t and R.random() < .45: t = t.replace(a, b)
        if l != "S" and R.random() < .12: t = t.replace("'", " " if R.random() < .5 else "")
        if R.random() < .15: t = t.replace("-", " ")
        t = re.sub(r"[^\W\d_]+", lambda m: gen.bruit(m.group(), pt), t)
        colle = out.endswith(("'", "’")) or t[:1] in ",.;" or not out
        out += ("" if colle else " ") + t.strip(" ")
    if R.random() < .25: out = gen.norm(out)
    elif R.random() < .3: out = out[:1].upper() + out[1:]
    return re.sub(r" +", " ", out).strip()

def simple():
    while 1:
        q = R.random(); i = "contenu"
        if q < .72: s = gen.contenu()
        elif q < .77: s, i = gen.corrige(), "corrige"
        elif q < .81: s, i = gen.retire(), "retire"
        elif q < .88: s, i = gen.question(), "question"
        else:
            s = gen.O(R.choice(gen.SAL)) if R.random() < .4 else sum([gen.O(x) + [(R.choice([",", ".", "et"]), "S")] for x in R.sample(gen.BLA, R.randint(1, 3))], [])[:-1]; i = "rien"
            if R.random() < .3: s = gen.neg() if R.random() < .6 else gen.autre()
        els = cible(s) if i == "contenu" else []
        if i == "contenu" and not els: i = "rien"
        t = salir(s)
        if 1 < len(t) < 600: return {"message": t, "attente": None, "reponse": {"intention": i, "elements": els}}

def suite():
    """Un deuxieme message qui corrige la liste en attente : c'est la memoire du contexte."""
    while not 0 < len(base := simple()["reponse"]["elements"]) < 5: pass
    lot = [dict(e) for e in base]; n = len(lot); i = R.randrange(n) if R.random() < .5 else n - 1; e = lot[i]
    nom = re.sub(r"^\S+ (?:(?:le|la|les|mon|ma|mes|du|un|une) )?", "", e["texte"]).strip() or e["texte"]
    qui = R.choice((["la première"] if i == 0 else []) + (["la dernière", "ça"] if i == n - 1 else []) + (["la deuxième"] if i == 1 else []) + [nom.lower()])
    if R.random() < .35:
        lot.pop(i); t = R.choice(["enlève", "supprime", "retire", "annule", "laisse tomber", "vire", "finalement pas"]) + " " + qui; k = "retire"
    else:
        q = R.choice([gen.quand, gen.quand, gen.quand_h, gen.recur])(); direct = i == n - 1 and R.random() < .55
        t = (R.choice(["non plutôt", "plutôt", "finalement", "en fait", "enfin non"]) + " " + q) if direct else R.choice(["mets", "décale", "passe", "repousse"]) + f" {qui} {q}"
        e["quand"] = q; k = "corrige"
        if e["genre"] in ("tache", "routine"): e["genre"] = "routine" if rythme(q) else "tache"
    return {"message": salir([(t, "O")]), "attente": base, "reponse": {"intention": k, "elements": lot}}

def prives():
    """prive/mes-phrases.jsonl : jamais dans git. Un tiers est garde de cote pour la mesure."""
    f = ICI / "prive" / "mes-phrases.jsonl"
    if not f.exists(): return []
    L = [json.loads(l) for l in f.read_text("utf8").splitlines() if l.strip()]
    for n, x in enumerate(L, 1):
        if d := controler(x["reponse"]): sys.exit(f"mes-phrases.jsonl ligne {n} : {d}")
    return [x for n, x in enumerate(L) if n % 3]

if __name__ == "__main__":
    N = int(sys.argv[1]) if len(sys.argv) > 1 else 40000; (ICI / "donnees").mkdir(exist_ok=True)
    interdits = {norm(l.split(" | ")[0]) for f in list(ICI.parent.glob("essais-*.txt")) + list(ICI.glob("essais-*.txt")) for l in f.read_text("utf8").splitlines() if l}
    vus, L = set(), []
    while len(L) < N:
        x = suite() if R.random() < .22 else simple(); c = norm(x["message"]) + str(x["attente"] or "")
        if c in vus or norm(x["message"]) in interdits and not x["attente"]: 
            if R.random() < .97: continue  # les messages tres courts se repetent forcement un peu
            if norm(x["message"]) in interdits: continue
        assert not controler(x["reponse"]), x; vus.add(c); L.append(x)
    P = prives(); regl = L[:500]; ent = L[500:] + P * 12; random.Random(1).shuffle(ent)
    for nom, l in (("entrainement", ent), ("reglage", regl)):
        with open(ICI / "donnees" / f"{nom}.jsonl", "w", encoding="utf8") as f:
            for x in l: f.write(json.dumps(x, ensure_ascii=False) + "\n")
    print(len(ent), "exemples d'entrainement,", len(regl), "de reglage,", len(P), "phrases privees"); 
    for x in L[:12]: print("-", x["message"], "| attente", len(x["attente"] or []), "->", json.dumps(x["reponse"], ensure_ascii=False))
