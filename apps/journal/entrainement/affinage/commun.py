"""Ce que l'entrainement et la mesure partagent : la consigne, le format, la lecture de la reponse."""
import json, re, unicodedata, difflib, pathlib
ICI = pathlib.Path(__file__).resolve().parent
GENRES = ["tache", "routine", "fait", "projet", "idee"]
INTENTIONS = ["contenu", "corrige", "retire", "question", "rien"]
CONSIGNE = ("Tu lis un message et tu le ranges. Réponds uniquement en JSON : "
            '{"intention": "contenu|corrige|retire|question|rien", "elements": [{"genre": "tache|routine|fait|projet|idee", "texte": "...", "quand": "..."}]}. '
            "texte : l'action à l'infinitif, sans faute. quand : les mots de temps du message, ou vide. "
            "Ce qui n'a pas été fait, ou a été fait par quelqu'un d'autre, ne compte pas. "
            "Si une liste en attente est donnée et que le message la corrige, rends la liste entière corrigée.")

def demande(texte, attente=None):
    return texte if not attente else "En attente : " + json.dumps(attente, ensure_ascii=False) + "\nMessage : " + texte

def messages(texte, attente=None):
    return [{"role": "system", "content": CONSIGNE}, {"role": "user", "content": demande(texte, attente)}]

def invite(tok, texte, attente=None):
    # enable_thinking=False : on veut du JSON tout de suite, pas un raisonnement.
    return tok.apply_chat_template(messages(texte, attente), tokenize=False, add_generation_prompt=True, enable_thinking=False)

def controler(r):
    """Renvoie la liste des defauts d'une reponse (vide = bonne forme)."""
    if not isinstance(r, dict): return ["pas un objet"]
    d = []
    if r.get("intention") not in INTENTIONS: d.append("intention")
    if not isinstance(r.get("elements"), list): return d + ["elements"]
    for e in r["elements"]:
        if not isinstance(e, dict) or e.get("genre") not in GENRES or not isinstance(e.get("texte"), str) or not e["texte"].strip() or not isinstance(e.get("quand"), str): d.append(f"element {e}")
    return d

def lire_reponse(s):
    m = re.search(r"\{.*\}", s, re.S)
    try: r = json.loads(m.group()) if m else None
    except ValueError: r = None
    return r if r is not None and not controler(r) else None

def norm(s): return "".join(c for c in unicodedata.normalize("NFD", s.lower().replace("œ", "oe")) if unicodedata.category(c) != "Mn")
def contient(texte, mot):
    """« rapport » satisfait « raport » : corriger une faute n'est pas une erreur."""
    t = norm(texte); return mot in t or any(difflib.SequenceMatcher(None, w, mot).ratio() >= .76 for w in re.findall(r"\w+", t))
LETTRES = {"T": "tache", "R": "routine", "F": "fait", "P": "projet", "I": "idee"}
def juste(r, attendu):
    if r is None: return False
    if attendu in ("corrige", "retire", "question"): return r["intention"] == attendu
    if attendu in ("rien", "-"): return not r["elements"] and r["intention"] not in ("corrige", "retire", "question")
    att = [a.split(" ", 1) for a in attendu.split(" ; ")]; reste = list(r["elements"])
    if len(att) != len(reste): return False
    for g, m in att:
        i = next((i for i, e in enumerate(reste) if e["genre"] == LETTRES[g] and contient(e["texte"], m)), None)
        if i is None: return False
        reste.pop(i)
    return True
